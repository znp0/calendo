import { randomUUID } from 'node:crypto';

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { JWTPayload } from 'jose';

import { hashPassword } from '@/modules/auth/password';
import { PrismaService } from '@/modules/prisma/prisma.service';

import { migrateTestDatabase } from '@test/support/migrated-test-database';
import { createOidcProvider } from '@test/support/oidc-provider';
import { createTestApp } from '@test/support/test-app';
import { getSetCookie, testSessionSecret } from '@test/support/test-session';

const auth = '/api/v1/auth';
const sso = `${auth}/sso`;
const password = 'disposable sso test password';

describe('SSO and explicit identity connections', () => {
  let database: Awaited<ReturnType<typeof migrateTestDatabase>>;
  let provider: Awaited<ReturnType<typeof createOidcProvider>>;
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let passwordHash: string;

  beforeAll(async () => {
    database = await migrateTestDatabase();
    provider = await createOidcProvider();
    passwordHash = await hashPassword(password);
  });

  beforeEach(async () => {
    app = await createTestApp({
      NODE_ENV: 'test',
      DATABASE_URL: database.databaseUrl,
      SESSION_SECRET: testSessionSecret,
      SWAGGER_ENABLED: 'true',
      SSO_ENABLED: 'true',
      SSO_ISSUER: provider.issuer,
      SSO_CLIENT_ID: provider.clientId,
      SSO_CLIENT_SECRET: provider.clientSecret,
      SSO_CALLBACK_URL: 'http://127.0.0.1:3000/api/v1/auth/sso/callback',
    });
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.ssoIdentity.deleteMany();
  });

  afterEach(async () => {
    await app?.close();
  });
  afterAll(async () => {
    await provider?.close();
    await database?.close();
  });

  async function account() {
    return prisma.user.create({
      data: {
        name: 'Nguyễn An',
        email: `${randomUUID()}@example.test`,
        passwordHash,
      },
    });
  }

  async function client(email?: string) {
    const agent = request.agent(app.getHttpServer());
    let response = await agent.get(`${auth}/csrf`).expect(200);
    if (email) {
      response = await agent
        .post(`${auth}/login`)
        .set('X-CSRF-Token', response.body.csrfToken)
        .send({ email, password })
        .expect(200);
    }
    return {
      agent,
      csrfToken: String(response.body.csrfToken),
      cookie: getSetCookie(response).split(';')[0]!,
    };
  }

  async function start(
    current: Awaited<ReturnType<typeof client>>,
    linking = false,
  ) {
    const response = await current.agent
      .post(`${sso}/${linking ? 'connection' : 'login'}`)
      .set('X-CSRF-Token', current.csrfToken)
      .expect(200);
    return String(response.body.authorizationUrl);
  }

  async function connect() {
    const user = await account();
    const current = await client(user.email);
    const authorizationUrl = await start(current, true);
    await current.agent
      .get(provider.callback(authorizationUrl))
      .expect(302)
      .expect('Location', '/account?notice=sso-connected');
    return user;
  }

  it('protects start requests with CSRF and linking with an active session', async () => {
    await request(app.getHttpServer()).get(sso).expect(200, { enabled: true });
    await request(app.getHttpServer()).get(`${sso}/connection`).expect(401);
    const anonymous = await client();
    await anonymous.agent
      .post(`${sso}/connection`)
      .set('X-CSRF-Token', anonymous.csrfToken)
      .expect(401);
    await anonymous.agent.post(`${sso}/login`).expect(403);
    const user = await account();
    const member = await client(user.email);
    await member.agent
      .get(`${sso}/connection`)
      .expect(200, { connected: false });
    await member.agent.post(`${sso}/connection`).expect(403);
    await member.agent
      .post(`${sso}/login`)
      .set('X-CSRF-Token', member.csrfToken)
      .expect(409);
  });

  it('connects explicitly, rotates sessions and CSRF, and uses only Calendo roles', async () => {
    const user = await connect();
    const current = await client();
    const authorizationUrl = await start(current);
    const authorization = new URL(authorizationUrl);
    expect(authorization.searchParams.get('code_challenge_method')).toBe(
      'S256',
    );
    expect(authorization.searchParams.get('nonce')).toBeTruthy();
    expect(authorization.searchParams.get('scope')).toBe('openid');
    const callback = provider.callback(authorizationUrl, 'central-user', {
      roles: ['ADMIN'],
    });
    const signedIn = await current.agent
      .get(callback)
      .expect(302)
      .expect('Location', '/');
    expect(getSetCookie(signedIn).split(';')[0]).not.toBe(current.cookie);
    const csrf = await current.agent.get(`${auth}/csrf`).expect(200);
    expect(csrf.body.csrfToken).not.toBe(current.csrfToken);
    await request(app.getHttpServer())
      .get(`${auth}/me`)
      .set('Cookie', current.cookie)
      .expect(401);
    const me = await current.agent.get(`${auth}/me`).expect(200);
    expect(me.body).toEqual({
      id: user.id,
      name: user.name,
      email: user.email,
      role: 'MEMBER',
    });
    await current.agent
      .get(`${sso}/connection`)
      .expect(200, { connected: true });
    await current.agent
      .get(callback)
      .expect(302)
      .expect('Location', '/login?notice=sso-expired');
    await current.agent
      .post(`${auth}/logout`)
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .expect(204);
    await current.agent.get(`${auth}/me`).expect(401);
    const stored = await prisma.session.findMany();
    expect(JSON.stringify(stored)).not.toContain('disposable-access-token');
  });

  it('refuses unknown identities even when their email matches and does not create users', async () => {
    const user = await account();
    const before = await prisma.user.count();
    const current = await client();
    await current.agent
      .get(
        provider.callback(await start(current), 'unknown', {
          email: user.email,
          email_verified: true,
        }),
      )
      .expect(302)
      .expect('Location', '/login?notice=sso-unconnected');
    await current.agent.get(`${auth}/me`).expect(401);
    expect(await prisma.user.count()).toBe(before);
    expect(await prisma.ssoIdentity.count()).toBe(0);
  });

  it('rejects expired, missing, duplicate, and cross-browser state without exchanging codes', async () => {
    const current = await client();
    const other = await client();
    const authorizationUrl = await start(current);
    const callback = provider.callback(authorizationUrl);
    const before = provider.exchanges;
    for (const path of [`${sso}/callback`, `${callback}&state=duplicate`]) {
      await current.agent
        .get(path)
        .expect(302)
        .expect('Location', '/login?notice=sso-expired');
    }
    await other.agent
      .get(callback)
      .expect(302)
      .expect('Location', '/login?notice=sso-expired');
    expect(
      await prisma.ssoTransaction.count({
        where: { state: new URL(authorizationUrl).searchParams.get('state')! },
      }),
    ).toBe(1);
    await prisma.ssoTransaction.updateMany({
      data: { expiresAt: new Date(0) },
    });
    await current.agent
      .get(callback)
      .expect(302)
      .expect('Location', '/login?notice=sso-expired');
    expect(provider.exchanges).toBe(before);
  });

  it('consumes a callback exactly once under concurrent requests', async () => {
    await connect();
    const current = await client();
    const callback = provider.callback(await start(current));
    const before = provider.exchanges;
    const responses = await Promise.all(
      [0, 1].map(() =>
        request(app.getHttpServer())
          .get(callback)
          .set('Cookie', current.cookie),
      ),
    );
    expect(
      responses.map((response) => String(response.headers.location)).sort(),
    ).toEqual(['/', '/login?notice=sso-expired'].sort());
    expect(provider.exchanges).toBe(before + 1);
  });

  it.each([
    ['nonce', { nonce: 'wrong-nonce' }, false],
    ['issuer', { iss: 'https://other.example' }, false],
    ['audience', { aud: 'other-client' }, false],
    ['expiry', { exp: 1 }, false],
    ['signature', {}, true],
  ] satisfies [string, JWTPayload, boolean][])(
    'rejects an invalid %s and consumes the attempt',
    async (_name, claims, wrongKey) => {
      const current = await client();
      const callback = provider.callback(
        await start(current),
        'central-user',
        claims,
        wrongKey,
      );
      await current.agent
        .get(callback)
        .expect(302)
        .expect('Location', '/login?notice=sso-failed');
      await current.agent
        .get(callback)
        .expect(302)
        .expect('Location', '/login?notice=sso-expired');
      await current.agent.get(`${auth}/me`).expect(401);
    },
  );

  it('returns safe cancellation notices without echoing provider data', async () => {
    const current = await client();
    const authorization = new URL(await start(current));
    const response = await current.agent
      .get(`${sso}/callback`)
      .query({
        state: authorization.searchParams.get('state'),
        error: 'access_denied',
        error_description: 'secret-provider-data',
      })
      .expect(302);
    expect(response.headers.location).toBe('/login?notice=sso-cancelled');
    expect(response.text).not.toContain('secret-provider-data');
    expect(response.headers['referrer-policy']).toBe('no-referrer');
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('rejects identity reuse and leaves both existing connections intact', async () => {
    const existing = await connect();
    const another = await account();
    const current = await client(another.email);
    await current.agent
      .get(provider.callback(await start(current, true)))
      .expect(302)
      .expect('Location', '/account?notice=sso-conflict');
    expect(
      await prisma.ssoIdentity.findUnique({ where: { userId: existing.id } }),
    ).not.toBeNull();
    expect(
      await prisma.ssoIdentity.findUnique({ where: { userId: another.id } }),
    ).toBeNull();
    const first = await client(existing.email);
    await first.agent
      .post(`${sso}/connection`)
      .set('X-CSRF-Token', first.csrfToken)
      .expect(409);
  });

  it('allows only one of two competing connections to the same Calendo account', async () => {
    const user = await account();
    const first = await client(user.email);
    const second = await client(user.email);
    const firstCallback = provider.callback(
      await start(first, true),
      'first-identity',
    );
    const secondCallback = provider.callback(
      await start(second, true),
      'second-identity',
    );
    const responses = await Promise.all([
      first.agent.get(firstCallback),
      second.agent.get(secondCallback),
    ]);
    expect(
      responses.map((response) => String(response.headers.location)).sort(),
    ).toEqual(
      ['/account?notice=sso-connected', '/account?notice=sso-conflict'].sort(),
    );
    expect(await prisma.ssoIdentity.count({ where: { userId: user.id } })).toBe(
      1,
    );
  });

  it.each(['deactivated', 'password-changed', 'signed-out'] as const)(
    'rejects linking when the original account/session is %s',
    async (change) => {
      const user = await account();
      const current = await client(user.email);
      const callback = provider.callback(await start(current, true));
      if (change === 'deactivated') {
        await prisma.user.update({
          where: { id: user.id },
          data: { status: 'INACTIVE' },
        });
      } else if (change === 'password-changed') {
        await prisma.user.update({
          where: { id: user.id },
          data: { sessionVersion: { increment: 1 } },
        });
      } else {
        await current.agent
          .post(`${auth}/logout`)
          .set('X-CSRF-Token', current.csrfToken)
          .expect(204);
      }
      const response = await current.agent.get(callback).expect(302);
      expect(response.headers.location).toMatch(/notice=sso-expired$/);
      expect(
        await prisma.ssoIdentity.count({ where: { userId: user.id } }),
      ).toBe(0);
    },
  );

  it('blocks deactivated accounts and uses session-version revocation after SSO login', async () => {
    const user = await connect();
    const current = await client();
    await current.agent
      .get(provider.callback(await start(current)))
      .expect(302)
      .expect('Location', '/');
    await prisma.user.update({
      where: { id: user.id },
      data: { sessionVersion: { increment: 1 } },
    });
    await current.agent.get(`${auth}/me`).expect(401);
    await prisma.user.update({
      where: { id: user.id },
      data: { status: 'INACTIVE' },
    });
    const another = await client();
    await another.agent
      .get(provider.callback(await start(another)))
      .expect(302)
      .expect('Location', '/login?notice=sso-unconnected');
  });

  it('documents the public callback and session/CSRF-protected start endpoints', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/openapi.json')
      .expect(200);
    expect(response.body.paths[`${sso}/connection`].post.security).toEqual([
      { session: [], csrf: [] },
    ]);
    expect(response.body.paths[`${sso}/login`].post.security).toEqual([
      { session: [], csrf: [] },
    ]);
    expect(response.body.paths[`${sso}/callback`].get.responses).toHaveProperty(
      '302',
    );
  });

  it.each(['disabled', 'unavailable'] as const)(
    'keeps password access when SSO is %s',
    async (mode) => {
      const isolatedApp = await createTestApp({
        NODE_ENV: 'test',
        DATABASE_URL: database.databaseUrl,
        SESSION_SECRET: testSessionSecret,
        SSO_ENABLED: String(mode === 'unavailable'),
        SSO_ISSUER: `${provider.issuer}unavailable`,
        SSO_CLIENT_ID: provider.clientId,
        SSO_CLIENT_SECRET: provider.clientSecret,
        SSO_CALLBACK_URL: 'http://127.0.0.1:3000/api/v1/auth/sso/callback',
      });
      try {
        await isolatedApp.init();
        const agent = request.agent(isolatedApp.getHttpServer());
        await agent.get(sso).expect(200, { enabled: mode === 'unavailable' });
        const csrf = await agent.get(`${auth}/csrf`).expect(200);
        await agent
          .post(`${sso}/login`)
          .set('X-CSRF-Token', csrf.body.csrfToken)
          .expect(503);
        const user = await account();
        await agent
          .post(`${auth}/login`)
          .set('X-CSRF-Token', csrf.body.csrfToken)
          .send({ email: user.email, password })
          .expect(200);
        await agent.get(`${auth}/me`).expect(200);
        await agent.get(`${sso}/connection`).expect(200, { connected: false });
      } finally {
        await isolatedApp.close();
      }
    },
  );
});
