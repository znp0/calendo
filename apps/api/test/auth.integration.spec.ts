import { randomBytes } from 'node:crypto';

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';
import { Controller, Get, Post, Req } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { verify } from 'argon2';
import request from 'supertest';
import type { Response } from 'supertest';

import { Roles } from '../src/modules/auth/auth.decorators.js';
import type { AuthenticatedRequest } from '../src/modules/auth/authenticated-request.js';
import { hashPassword } from '../src/modules/auth/password.js';
import { PrismaService } from '../src/modules/prisma/prisma.service.js';
import { migrateTestDatabase } from './support/migrated-test-database.js';
import { createTestApp } from './support/test-app.js';
import { getSetCookie, testSessionSecret } from './support/test-session.js';

@Controller('test-auth')
class TestAuthController {
  @Get('account')
  account(@Req() req: AuthenticatedRequest) {
    return req.user;
  }

  @Roles(['ADMIN'])
  @Get('admin')
  admin() {
    return { allowed: true };
  }

  @Post('action')
  action() {
    return { allowed: true };
  }
}

const authPath = '/api/v1/auth';
const csrfPath = `${authPath}/csrf`;
const loginPath = `${authPath}/login`;
const testAuthPath = '/api/v1/test-auth';
const eightHoursMs = 8 * 60 * 60 * 1000;
const originalPassword = 'original test passphrase';
const newPassword = 'replacement test passphrase';

function readSession(response: Response) {
  const csrfToken: unknown = response.body.csrfToken;
  if (typeof csrfToken !== 'string') {
    throw new Error('Expected a CSRF token.');
  }

  const setCookie = getSetCookie(response);
  return { csrfToken, setCookie, cookie: setCookie.split(';', 1).join() };
}

function sessionHeaders({
  cookie,
  csrfToken,
}: {
  cookie: string;
  csrfToken: string;
}) {
  return { Cookie: cookie, 'X-CSRF-Token': csrfToken };
}

describe('authentication and persistent sessions', () => {
  let database: Awaited<ReturnType<typeof migrateTestDatabase>>;
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let originalPasswordHash: string;

  beforeAll(async () => {
    database = await migrateTestDatabase();
    originalPasswordHash = await hashPassword(originalPassword);
  });

  beforeEach(async () => {
    app = await createTestApp(
      {
        NODE_ENV: 'test',
        DATABASE_URL: database.databaseUrl,
        SESSION_SECRET: testSessionSecret,
      },
      [TestAuthController],
    );
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterEach(async () => {
    await app?.close();
  });

  afterAll(async () => {
    await database?.close();
  });

  async function issueSession() {
    const response = await request(app.getHttpServer())
      .get(csrfPath)
      .expect(200);
    const state = readSession(response);
    const stored = await prisma.session.findFirstOrThrow({
      where: { sess: { path: ['csrfToken'], equals: state.csrfToken } },
    });

    return { ...state, stored };
  }

  async function createAccount() {
    return prisma.user.create({
      data: {
        name: 'Session user',
        email: `${randomBytes(8).toString('hex')}@example.test`,
        passwordHash: originalPasswordHash,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        sessionVersion: true,
      },
    });
  }

  async function signIn(email: string, password: string) {
    const state = await issueSession();
    return request(app.getHttpServer())
      .post(loginPath)
      .set(sessionHeaders(state))
      .send({ email, password });
  }

  async function issueAuthenticatedSession() {
    const state = await issueSession();
    const user = await createAccount();
    const { sess, sid } = state.stored;

    if (!sess || typeof sess !== 'object' || Array.isArray(sess)) {
      throw new Error('Expected an object in the session store.');
    }

    await prisma.session.update({
      where: { sid },
      data: {
        sess: { ...sess, userId: user.id, sessionVersion: user.sessionVersion },
      },
    });
    return { ...state, user };
  }

  it('issues a persisted eight-hour session and reuses its CSRF token without extending expiry', async () => {
    const before = Date.now();
    const { csrfToken, cookie, setCookie, stored } = await issueSession();
    const after = Date.now();

    expect(csrfToken).toMatch(/^[a-f0-9]{64}$/);
    expect(setCookie).toMatch(/^calendo\.sid=/);
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).not.toContain('; Secure');
    expect(stored.expire.getTime()).toBeGreaterThanOrEqual(
      before + eightHoursMs - 1000,
    );
    expect(stored.expire.getTime()).toBeLessThanOrEqual(
      after + eightHoursMs + 1000,
    );

    const repeated = await request(app.getHttpServer())
      .get(csrfPath)
      .set('Cookie', cookie)
      .expect(200, { csrfToken });
    expect(repeated.headers['set-cookie']).toBeUndefined();
    await expect(
      prisma.session.findUnique({ where: { sid: stored.sid } }),
    ).resolves.toMatchObject({ expire: stored.expire });
  });

  it('protects login with CSRF, rotates the session, and clears it on logout', async () => {
    const { sessionVersion: _version, ...user } = await createAccount();
    const first = await issueSession();
    const second = await issueSession();
    const client = request(app.getHttpServer());
    const credentials = {
      email: ` ${user.email.toUpperCase()} `,
      password: originalPassword,
    };

    for (const headers of [
      { Cookie: first.cookie },
      { 'X-CSRF-Token': first.csrfToken },
      { Cookie: first.cookie, 'X-CSRF-Token': second.csrfToken },
    ]) {
      const response = await client
        .post(loginPath)
        .set(headers)
        .send(credentials)
        .expect(403);
      expect(response.body.code).toBe('INVALID_CSRF_TOKEN');
    }

    const signedIn = await client
      .post(loginPath)
      .set(sessionHeaders(first))
      .send(credentials)
      .expect(200);
    const state = readSession(signedIn);

    expect(signedIn.body).toEqual({ user, csrfToken: state.csrfToken });
    expect(state.cookie).not.toBe(first.cookie);
    expect(state.csrfToken).not.toBe(first.csrfToken);
    await expect(
      prisma.session.findUnique({ where: { sid: first.stored.sid } }),
    ).resolves.toBeNull();

    const me = `${authPath}/me`;
    const logout = `${authPath}/logout`;
    await client.get(me).set('Cookie', first.cookie).expect(401);
    await client.get(me).set('Cookie', state.cookie).expect(200, user);
    await client
      .post(logout)
      .set({ Cookie: state.cookie, 'X-CSRF-Token': first.csrfToken })
      .expect(403);
    const signedOut = await client
      .post(logout)
      .set(sessionHeaders(state))
      .expect(204);
    expect(getSetCookie(signedOut)).toMatch(/^calendo\.sid=;/);
    await client.get(me).set('Cookie', state.cookie).expect(401);
  });

  it('rejects short login passwords as invalid input', async () => {
    const account = await createAccount();
    const response = await signIn(account.email, 'a'.repeat(14));

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'VALIDATION_ERROR',
      fieldErrors: { password: expect.any(Array) },
    });
  });

  it('rejects incorrect credentials and inactive accounts with the same response', async () => {
    const active = await createAccount();
    const inactive = await createAccount();
    await prisma.user.update({
      where: { id: inactive.id },
      data: { status: 'INACTIVE' },
    });

    for (const [email, password] of [
      [active.email, 'incorrect password'],
      [inactive.email, originalPassword],
      ['missing@example.test', originalPassword],
    ] as const) {
      const response = await signIn(email, password);
      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({
        code: 'UNAUTHENTICATED',
        message: 'Invalid email or password.',
      });
      expect(response.headers['set-cookie']).toBeUndefined();
    }
  });

  it('changes the password, revokes both clients, and requires the new password for another login', async () => {
    const user = await createAccount();
    const first = readSession(await signIn(user.email, originalPassword));
    const second = readSession(await signIn(user.email, originalPassword));
    const client = request(app.getHttpServer());
    const passwordPath = `${authPath}/password`;

    await client
      .patch(passwordPath)
      .set('Cookie', first.cookie)
      .send({
        currentPassword: originalPassword,
        newPassword,
      })
      .expect(403);
    const incorrect = await client
      .patch(passwordPath)
      .set(sessionHeaders(first))
      .send({
        currentPassword: 'incorrect password',
        newPassword,
      })
      .expect(403);
    expect(incorrect.body.code).toBe('INVALID_CURRENT_PASSWORD');
    await client
      .patch(passwordPath)
      .set(sessionHeaders(first))
      .send({
        currentPassword: originalPassword,
        newPassword: originalPassword,
      })
      .expect(400);

    const changed = await client
      .patch(passwordPath)
      .set(sessionHeaders(first))
      .send({
        currentPassword: originalPassword,
        newPassword,
      })
      .expect(204);
    expect(getSetCookie(changed)).toMatch(/^calendo\.sid=;/);
    await client.get(`${authPath}/me`).set('Cookie', first.cookie).expect(401);
    await client.get(`${authPath}/me`).set('Cookie', second.cookie).expect(401);

    const oldLogin = await signIn(user.email, originalPassword);
    expect(oldLogin.status).toBe(401);
    const newLogin = await signIn(user.email, newPassword);
    expect(newLogin.status).toBe(200);
    const updated = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(updated.passwordHash).toMatch(/^\$argon2id\$/);
    expect(updated.passwordHash).not.toBe(originalPasswordHash);
    await expect(verify(updated.passwordHash, newPassword)).resolves.toBe(true);
  });

  it('commits only one of two concurrent changes made with the same current password', async () => {
    const user = await createAccount();
    const first = readSession(await signIn(user.email, originalPassword));
    const second = readSession(await signIn(user.email, originalPassword));
    const client = request(app.getHttpServer());
    const path = `${authPath}/password`;
    const otherPassword = 'second replacement test passphrase';

    const [firstChange, secondChange] = await Promise.all([
      client
        .patch(path)
        .set(sessionHeaders(first))
        .send({ currentPassword: originalPassword, newPassword }),
      client.patch(path).set(sessionHeaders(second)).send({
        currentPassword: originalPassword,
        newPassword: otherPassword,
      }),
    ]);

    expect([firstChange.status, secondChange.status].toSorted()).toEqual([
      204, 401,
    ]);
    const updated = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(updated.sessionVersion).toBe(1);
    const winningPassword =
      firstChange.status === 204 ? newPassword : otherPassword;
    await expect(verify(updated.passwordHash, winningPassword)).resolves.toBe(
      true,
    );
  });

  it('rate-limits login attempts from the same client', async () => {
    const state = await issueSession();
    const client = request(app.getHttpServer());
    const credentials = {
      email: 'missing@example.test',
      password: originalPassword,
    };

    for (let attempt = 0; attempt < 10; attempt += 1) {
      await client
        .post(loginPath)
        .set(sessionHeaders(state))
        .send(credentials)
        .expect(401);
    }

    const anotherSession = await issueSession();
    const limited = await client
      .post(loginPath)
      .set(sessionHeaders(anotherSession))
      .send(credentials)
      .expect(429);
    expect(limited.body.code).toBe('TOO_MANY_REQUESTS');
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('requires a valid session for protected routes and rejects expired or deactivated accounts', async () => {
    const { cookie, stored, user } = await issueAuthenticatedSession();
    const client = request(app.getHttpServer());
    const account = `${testAuthPath}/account`;

    await client.get(account).expect(401);
    await client.get(account).set('Cookie', cookie).expect(200, {
      id: user.id,
      name: user.name,
      email: user.email,
      role: 'MEMBER',
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { status: 'INACTIVE' },
    });
    await client.get(account).set('Cookie', cookie).expect(401);
    await prisma.user.update({
      where: { id: user.id },
      data: { status: 'ACTIVE' },
    });

    await prisma.session.update({
      where: { sid: stored.sid },
      data: { expire: new Date(0) },
    });
    await client.get(account).set('Cookie', cookie).expect(401);
  });

  it('enforces current roles and requires CSRF on authenticated writes', async () => {
    const { cookie, csrfToken, user } = await issueAuthenticatedSession();
    const client = request(app.getHttpServer());
    const admin = `${testAuthPath}/admin`;
    const action = `${testAuthPath}/action`;

    await client.get(admin).set('Cookie', cookie).expect(403);
    await prisma.user.update({
      where: { id: user.id },
      data: { role: 'ADMIN' },
    });
    await client.get(admin).set('Cookie', cookie).expect(200);
    await prisma.user.update({
      where: { id: user.id },
      data: { role: 'MEMBER' },
    });
    await client.get(admin).set('Cookie', cookie).expect(403);

    await client.post(action).set('Cookie', cookie).expect(403);
    await client
      .post(action)
      .set({ Cookie: cookie, 'X-CSRF-Token': csrfToken })
      .expect(201, { allowed: true });
  });

  it.each(['true', 'false'])(
    'handles production HTTPS with proxy trust %s',
    async (trustProxy) => {
      const productionApp = await createTestApp({
        NODE_ENV: 'production',
        DATABASE_URL: database.databaseUrl,
        SESSION_SECRET: testSessionSecret,
        TRUST_PROXY: trustProxy,
      });

      try {
        await productionApp.init();
        const client = request(productionApp.getHttpServer());
        const plain = await client.get(csrfPath).expect(200);
        expect(plain.headers['set-cookie']).toBeUndefined();

        const forwarded = await client
          .get(csrfPath)
          .set('X-Forwarded-Proto', 'https')
          .expect(200);
        if (trustProxy === 'true') {
          expect(getSetCookie(forwarded)).toContain('; Secure');
        } else {
          expect(forwarded.headers['set-cookie']).toBeUndefined();
        }
      } finally {
        await productionApp.close();
      }
    },
  );
});
