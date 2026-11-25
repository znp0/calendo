import { randomBytes } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { Controller, Get, Post, Req } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { Public, Roles } from '../src/modules/auth/auth.decorators.js';
import type { AuthenticatedRequest } from '../src/modules/auth/authenticated-request.js';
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

  // This public route exercises the guard that will protect login.
  @Public()
  @Post('login')
  login() {
    return { allowed: true };
  }

  @Post('action')
  action() {
    return { allowed: true };
  }
}

const csrfPath = '/api/v1/auth/csrf';
const testAuthPath = '/api/v1/test-auth';
const eightHoursMs = 8 * 60 * 60 * 1000;

describe('persistent sessions and access guards', () => {
  let database: Awaited<ReturnType<typeof migrateTestDatabase>>;
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    database = await migrateTestDatabase();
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

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      await database?.close();
    }
  });

  async function issueSession() {
    const response = await request(app.getHttpServer())
      .get(csrfPath)
      .expect(200);
    const csrfToken: unknown = response.body.csrfToken;
    if (typeof csrfToken !== 'string') {
      throw new Error('Expected a CSRF token.');
    }

    const setCookie = getSetCookie(response);
    const cookie = setCookie.split(';', 1).join();
    const stored = await prisma.session.findFirstOrThrow({
      where: { sess: { path: ['csrfToken'], equals: csrfToken } },
    });

    return { csrfToken, cookie, setCookie, stored };
  }

  async function issueAuthenticatedSession() {
    const state = await issueSession();
    const user = await prisma.user.create({
      data: {
        name: 'Session user',
        email: `${randomBytes(8).toString('hex')}@example.test`,
        passwordHash: 'fixture-hash',
      },
    });
    const { sess, sid } = state.stored;

    if (!sess || typeof sess !== 'object' || Array.isArray(sess)) {
      throw new Error('Expected an object in the session store.');
    }

    await prisma.session.update({
      where: { sid },
      data: { sess: { ...sess, userId: user.id } },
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

  it('checks CSRF even on public POSTs and binds the token to its cookie', async () => {
    const first = await issueSession();
    const second = await issueSession();
    const client = request(app.getHttpServer());

    for (const headers of [
      { Cookie: first.cookie },
      { 'X-CSRF-Token': first.csrfToken },
      { Cookie: first.cookie, 'X-CSRF-Token': second.csrfToken },
    ]) {
      const response = await client
        .post(`${testAuthPath}/login`)
        .set(headers)
        .expect(403);
      expect(response.body.code).toBe('INVALID_CSRF_TOKEN');
    }

    await client
      .post(`${testAuthPath}/login`)
      .set({ Cookie: first.cookie, 'X-CSRF-Token': first.csrfToken })
      .expect(201, { allowed: true });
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
