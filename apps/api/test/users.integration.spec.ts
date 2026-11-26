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
import type { Response } from 'supertest';

import { hashPassword } from '@/modules/auth/password';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { createTestApp } from '@test/support/test-app';
import { migrateTestDatabase } from '@test/support/migrated-test-database';
import { getSetCookie, testSessionSecret } from '@test/support/test-session';

const usersPath = '/api/v1/users';
const authPath = '/api/v1/auth';
const password = 'initial integration test password';
const profile = {
  name: '  Nguyễn An  ',
  email: '  An@Example.TEST  ',
  password,
};

function sessionHeaders(response: Response) {
  const csrfToken: unknown = response.body.csrfToken;
  if (typeof csrfToken !== 'string') {
    throw new Error('Expected a CSRF token.');
  }

  return {
    Cookie: getSetCookie(response).split(';', 1).join(),
    'X-CSRF-Token': csrfToken,
  };
}

describe('administrator user management', () => {
  let database: Awaited<ReturnType<typeof migrateTestDatabase>>;
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let passwordHash: string;
  let admin: { id: string; email: string };

  beforeAll(async () => {
    database = await migrateTestDatabase();
    passwordHash = await hashPassword(password);
  });

  beforeEach(async () => {
    app = await createTestApp({
      NODE_ENV: 'test',
      DATABASE_URL: database.databaseUrl,
      SESSION_SECRET: testSessionSecret,
    });
    await app.init();
    prisma = app.get(PrismaService);

    await prisma.booking.deleteMany();
    await prisma.room.deleteMany();
    await prisma.user.deleteMany();
    await prisma.session.deleteMany();
    admin = await prisma.user.create({
      data: {
        name: 'Admin',
        email: 'admin@example.test',
        passwordHash,
        role: 'ADMIN',
      },
      select: { id: true, email: true },
    });
  });

  afterEach(async () => {
    await app?.close();
  });

  afterAll(async () => {
    await database?.close();
  });

  async function signIn(email: string, status = 200) {
    const csrf = await request(app.getHttpServer())
      .get(`${authPath}/csrf`)
      .expect(200);
    return request(app.getHttpServer())
      .post(`${authPath}/login`)
      .set(sessionHeaders(csrf))
      .send({ email, password })
      .expect(status);
  }

  it('requires an admin session and enforces CSRF on writes', async () => {
    const member = await prisma.user.create({
      data: { name: 'Member', email: 'member@example.test', passwordHash },
    });
    const memberSession = sessionHeaders(await signIn(member.email));
    const adminSession = sessionHeaders(await signIn(admin.email));
    const api = request(app.getHttpServer());

    await api.get(usersPath).expect(401);
    await api.get(usersPath).set(memberSession).expect(403);
    await api.post(usersPath).set(memberSession).send(profile).expect(403);
    await api
      .patch(`${usersPath}/${member.id}`)
      .set(memberSession)
      .send({ role: 'ADMIN' })
      .expect(403);
    await api
      .post(usersPath)
      .set('Cookie', adminSession.Cookie)
      .send(profile)
      .expect(403)
      .expect(({ body }) => expect(body.code).toBe('INVALID_CSRF_TOKEN'));
  });

  it('creates an active account that can sign in and returns only public account fields', async () => {
    const session = sessionHeaders(await signIn(admin.email));
    const api = request(app.getHttpServer());
    const created = await api
      .post(usersPath)
      .set(session)
      .send(profile)
      .expect(201);

    expect(created.body).toEqual({
      id: expect.any(String),
      name: 'Nguyễn An',
      email: 'an@example.test',
      role: 'MEMBER',
      status: 'ACTIVE',
      createdAt: expect.stringMatching(/Z$/u),
      updatedAt: expect.stringMatching(/Z$/u),
    });
    await signIn('an@example.test');

    await api
      .post(usersPath)
      .set(session)
      .send({ ...profile, email: 'AN@example.test' })
      .expect(409)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          code: 'EMAIL_IN_USE',
          fieldErrors: { email: [expect.any(String)] },
        }),
      );
  });

  it('paginates and combines role, status and literal case-insensitive search filters', async () => {
    await prisma.user.createMany({
      data: [
        { name: 'Alpha_team', email: 'a@example.test', passwordHash },
        { name: 'Beta', email: 'beta_team@example.test', passwordHash },
        {
          name: 'Inactive_team',
          email: 'inactive@example.test',
          passwordHash,
          status: 'INACTIVE',
        },
        {
          name: 'Admin_team',
          email: 'another-admin@example.test',
          passwordHash,
          role: 'ADMIN',
        },
        { name: 'OtherXteam', email: 'other@example.test', passwordHash },
      ],
    });
    const session = sessionHeaders(await signIn(admin.email));
    const filters = {
      role: 'MEMBER',
      status: 'ACTIVE',
      search: '_TEAM',
      pageSize: 1,
    };
    const api = request(app.getHttpServer());

    for (const [index, email] of [
      'a@example.test',
      'beta_team@example.test',
    ].entries()) {
      const page = index + 1;
      const response = await api
        .get(usersPath)
        .query({ ...filters, page })
        .set(session)
        .expect(200);
      expect(response.body).toEqual({
        items: [expect.objectContaining({ email })],
        page,
        pageSize: 1,
        total: 2,
      });
      expect(response.body.items[0]).not.toHaveProperty('passwordHash');
      expect(response.body.items[0]).not.toHaveProperty('sessionVersion');
    }

    await api
      .get(usersPath)
      .query({ ...filters, page: 3 })
      .set(session)
      .expect(200)
      .expect({ items: [], page: 3, pageSize: 1, total: 2 });
    await api
      .get(usersPath)
      .set(session)
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({ page: 1, pageSize: 20, total: 6 }),
      );
  });

  it('rejects invalid fields, empty updates and unknown account IDs', async () => {
    const session = sessionHeaders(await signIn(admin.email));
    const api = request(app.getHttpServer());

    await api
      .get(usersPath)
      .query({ page: 0, pageSize: 101 })
      .set(session)
      .expect(400)
      .expect(({ body }) =>
        expect(body.fieldErrors).toMatchObject({
          page: expect.any(Array),
          pageSize: expect.any(Array),
        }),
      );
    await api
      .post(usersPath)
      .set(session)
      .send({
        ...profile,
        name: ' ',
        email: 'invalid',
        password: 'short',
        role: null,
      })
      .expect(400)
      .expect(({ body }) =>
        expect(body.fieldErrors).toMatchObject({
          name: expect.any(Array),
          email: expect.any(Array),
          password: expect.any(Array),
          role: expect.any(Array),
        }),
      );
    await api
      .patch(`${usersPath}/${admin.id}`)
      .set(session)
      .send({ name: null, status: null, passwordHash: 'ignored' })
      .expect(400)
      .expect(({ body }) =>
        expect(body.fieldErrors).toMatchObject({
          name: expect.any(Array),
          status: expect.any(Array),
          passwordHash: expect.any(Array),
        }),
      );
    await api
      .patch(`${usersPath}/${admin.id}`)
      .set(session)
      .send({})
      .expect(400);
    await api
      .patch(`${usersPath}/invalid`)
      .set(session)
      .send({ name: 'Updated' })
      .expect(400);
    await api
      .patch(`${usersPath}/${randomUUID()}`)
      .set(session)
      .send({ name: 'Updated' })
      .expect(404);
  });

  it('updates profile and role, and rolls back changes when the email is in use', async () => {
    const member = await prisma.user.create({
      data: { name: 'Member', email: 'member@example.test', passwordHash },
    });
    const session = sessionHeaders(await signIn(admin.email));
    const memberSession = sessionHeaders(await signIn(member.email));
    const api = request(app.getHttpServer());
    const target = `${usersPath}/${member.id}`;

    await api
      .patch(target)
      .set(session)
      .send({ name: 'Replacement', email: ' ADMIN@Example.Test ' })
      .expect(409)
      .expect(({ body }) => expect(body.code).toBe('EMAIL_IN_USE'));
    expect(
      await prisma.user.findUniqueOrThrow({ where: { id: member.id } }),
    ).toEqual(member);

    const updated = await api
      .patch(target)
      .set(session)
      .send({ name: ' New name ', email: ' NEW@Example.Test ', role: 'ADMIN' })
      .expect(200);
    expect(updated.body).toMatchObject({
      id: member.id,
      name: 'New name',
      email: 'new@example.test',
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    expect(updated.body).not.toHaveProperty('passwordHash');
    expect(updated.body).not.toHaveProperty('sessionVersion');
    await api.get(usersPath).set(memberSession).expect(200);
  });

  it('revokes deactivated sessions after reactivation and preserves bookings', async () => {
    const member = await prisma.user.create({
      data: { name: 'Member', email: 'member@example.test', passwordHash },
    });
    const room = await prisma.room.create({
      data: { name: 'Meeting room', location: 'Floor 1', capacity: 4 },
    });
    const booking = await prisma.booking.create({
      data: {
        title: 'Historical meeting',
        roomId: room.id,
        organizerId: member.id,
        startsAt: new Date('2020-01-01T02:00:00Z'),
        endsAt: new Date('2020-01-01T03:00:00Z'),
      },
    });
    const memberSession = sessionHeaders(await signIn(member.email));
    const adminSession = sessionHeaders(await signIn(admin.email));
    const api = request(app.getHttpServer());
    const target = `${usersPath}/${member.id}`;

    await api.get(`${authPath}/me`).set(memberSession).expect(200);
    await api
      .patch(target)
      .set(adminSession)
      .send({ status: 'INACTIVE' })
      .expect(200)
      .expect(({ body }) => expect(body.status).toBe('INACTIVE'));
    await api.get(`${authPath}/me`).set(memberSession).expect(401);
    await signIn(member.email, 401);
    expect(
      await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }),
    ).toEqual(booking);

    await api
      .patch(target)
      .set(adminSession)
      .send({ status: 'ACTIVE' })
      .expect(200)
      .expect(({ body }) => expect(body.status).toBe('ACTIVE'));
    await api.get(`${authPath}/me`).set(memberSession).expect(401);
    await signIn(member.email);
  });

  it('blocks deactivation or demotion of the sole active admin', async () => {
    await prisma.user.create({
      data: {
        name: 'Inactive admin',
        email: 'inactive@example.test',
        passwordHash,
        role: 'ADMIN',
        status: 'INACTIVE',
      },
    });
    const session = sessionHeaders(await signIn(admin.email));
    const api = request(app.getHttpServer());

    for (const body of [{ status: 'INACTIVE' }, { role: 'MEMBER' }]) {
      await api
        .patch(`${usersPath}/${admin.id}`)
        .set(session)
        .send(body)
        .expect(409)
        .expect((response) =>
          expect(response.body.code).toBe('LAST_ACTIVE_ADMIN'),
        );
    }

    await api.get(usersPath).set(session).expect(200);
  });

  it('keeps an active administrator when two admins try to remove their own access', async () => {
    const otherAdmin = await prisma.user.create({
      data: {
        name: 'Second admin',
        email: 'second@example.test',
        passwordHash,
        role: 'ADMIN',
      },
    });
    const firstSession = sessionHeaders(await signIn(admin.email));
    const secondSession = sessionHeaders(await signIn(otherAdmin.email));
    const api = request(app.getHttpServer());

    const results = await Promise.all([
      api
        .patch(`${usersPath}/${admin.id}`)
        .set(firstSession)
        .send({ role: 'MEMBER' }),
      api
        .patch(`${usersPath}/${otherAdmin.id}`)
        .set(secondSession)
        .send({ status: 'INACTIVE' }),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(results.find(({ status }) => status === 409)?.body.code).toBe(
      'LAST_ACTIVE_ADMIN',
    );
    await expect(
      prisma.user.count({ where: { role: 'ADMIN', status: 'ACTIVE' } }),
    ).resolves.toBe(1);
  });

  it('documents user management schemas, cookie auth and CSRF in OpenAPI', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/api/openapi.json')
      .expect(200);

    expect(body.paths[usersPath]).toMatchObject({
      get: {
        security: [{ session: [] }],
        parameters: expect.arrayContaining(
          ['page', 'pageSize', 'role', 'status', 'search'].map((name) =>
            expect.objectContaining({ name, in: 'query', required: false }),
          ),
        ),
      },
      post: {
        security: [{ session: [], csrf: [] }],
        responses: { 201: expect.any(Object), 409: expect.any(Object) },
      },
    });
    expect(body.paths[`${usersPath}/{id}`].patch).toMatchObject({
      security: [{ session: [], csrf: [] }],
      responses: {
        400: expect.any(Object),
        401: expect.any(Object),
        403: expect.any(Object),
        404: expect.any(Object),
        409: expect.any(Object),
      },
    });
    expect(
      body.components.schemas.CreateUserDto.properties.password.writeOnly,
    ).toBe(true);
    expect(body.components.schemas.UpdateUserDto.properties).not.toHaveProperty(
      'password',
    );
    expect(body.components.schemas.UserDto.properties).not.toHaveProperty(
      'passwordHash',
    );
  });
});
