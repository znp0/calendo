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

import { hashPassword } from '@/modules/auth/password';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { migrateTestDatabase } from '@test/support/migrated-test-database';
import { createTestApp } from '@test/support/test-app';
import { testSessionSecret } from '@test/support/test-session';

const roomsPath = '/api/v1/rooms';
const authPath = '/api/v1/auth';
const adminEmail = 'admin@example.test';
const memberEmail = 'member@example.test';
const password = 'room integration test password';
const roomData = {
  name: 'Phòng họp A',
  location: 'Tầng 2',
  capacity: 8,
  amenities: ['Projector', 'Whiteboard'],
};

describe('room management and discovery', () => {
  let database: Awaited<ReturnType<typeof migrateTestDatabase>>;
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let passwordHash: string;
  let memberId: string;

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
    await prisma.user.create({
      data: { name: 'Admin', email: adminEmail, role: 'ADMIN', passwordHash },
    });
    const member = await prisma.user.create({
      data: { name: 'Member', email: memberEmail, passwordHash },
    });
    memberId = member.id;
  });

  afterEach(async () => {
    await app?.close();
  });

  afterAll(async () => {
    await database?.close();
  });

  async function signIn(email: string) {
    const agent = request.agent(app.getHttpServer());
    const csrf = await agent.get(`${authPath}/csrf`).expect(200);
    const login = await agent
      .post(`${authPath}/login`)
      .set('X-CSRF-Token', csrf.body.csrfToken as string)
      .send({ email, password })
      .expect(200);
    return { agent, csrfToken: login.body.csrfToken as string };
  }

  it('requires authentication for reads and an admin session with CSRF for writes', async () => {
    const room = await prisma.room.create({ data: roomData });
    const target = `${roomsPath}/${room.id}`;
    const guest = request(app.getHttpServer());
    await guest.get(roomsPath).expect(401);
    await guest.get(target).expect(401);
    await guest.post(roomsPath).send(roomData).expect(401);
    await guest.patch(target).send({ status: 'INACTIVE' }).expect(401);

    const member = await signIn(memberEmail);
    await member.agent.get(roomsPath).expect(200);
    await member.agent.get(target).expect(200);
    await member.agent
      .post(roomsPath)
      .set('X-CSRF-Token', member.csrfToken)
      .send(roomData)
      .expect(403);
    await member.agent
      .patch(target)
      .set('X-CSRF-Token', member.csrfToken)
      .send({ status: 'INACTIVE' })
      .expect(403);

    const admin = await signIn(adminEmail);
    await admin.agent
      .post(roomsPath)
      .send(roomData)
      .expect(403)
      .expect(({ body }) => expect(body.code).toBe('INVALID_CSRF_TOKEN'));
    await admin.agent
      .patch(target)
      .send({ status: 'INACTIVE' })
      .expect(403)
      .expect(({ body }) => expect(body.code).toBe('INVALID_CSRF_TOKEN'));
  });

  it('combines literal name, floor, capacity, and all amenity filters across pages', async () => {
    const matches = {
      ...roomData,
      name: 'Room_A',
      location: 'Floor_2',
    };
    await prisma.room.createMany({
      data: [
        matches,
        { ...matches, name: 'Room_B', capacity: 12 },
        { ...matches, name: 'RoomXA' },
        { ...matches, location: 'FloorX2' },
        { ...matches, location: 'Floor_20' },
        { ...matches, capacity: 7 },
        { ...matches, amenities: ['Projector'] },
        { ...matches, amenities: ['Whiteboard'] },
        { ...matches, name: 'Room_C', status: 'INACTIVE' },
      ],
    });
    const { agent } = await signIn(memberEmail);
    const filters = new URLSearchParams({
      name: ' ROOM_ ',
      location: ' floor_2 ',
      minCapacity: '8',
      pageSize: '1',
    });
    filters.append('amenities', ' Projector ');
    filters.append('amenities', 'Whiteboard');

    for (const [index, name] of ['Room_A', 'Room_B'].entries()) {
      const page = index + 1;
      await agent
        .get(`${roomsPath}?${filters}&page=${page}`)
        .expect(200)
        .expect(({ body }) =>
          expect(body).toEqual({
            items: [expect.objectContaining({ name })],
            page,
            pageSize: 1,
            total: 2,
          }),
        );
    }

    await agent.get(`${roomsPath}?${filters}&page=3`).expect(200, {
      items: [],
      page: 3,
      pageSize: 1,
      total: 2,
    });
    await agent
      .get(roomsPath)
      .query({ amenities: 'Whiteboard', status: 'ALL' })
      .expect(200)
      .expect(({ body }) => expect(body.total).toBe(8));
  });

  it('creates, edits, deactivates, and reactivates a room while preserving its reservations', async () => {
    const admin = await signIn(adminEmail);
    const member = await signIn(memberEmail);
    const { body: created } = await admin.agent
      .post(roomsPath)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        name: ` ${roomData.name} `,
        location: ` ${roomData.location} `,
        capacity: roomData.capacity,
        amenities: [' Projector ', ' Whiteboard '],
      })
      .expect(201);

    expect(created).toEqual({
      id: expect.any(String),
      ...roomData,
      status: 'ACTIVE',
      createdAt: expect.stringMatching(/Z$/u),
      updatedAt: expect.stringMatching(/Z$/u),
    });
    const roomId = created.id as string;
    const target = `${roomsPath}/${roomId}`;
    await member.agent.get(target).expect(200, created);

    const booking = await prisma.booking.create({
      data: {
        title: 'Existing reservation',
        roomId,
        organizerId: memberId,
        startsAt: new Date('2025-01-01T02:00:00Z'),
        endsAt: new Date('2025-01-01T03:00:00Z'),
      },
    });

    await admin.agent
      .patch(target)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        name: ' Updated ',
        location: ' Floor 3 ',
        capacity: 12,
        amenities: [],
      })
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          name: 'Updated',
          location: 'Floor 3',
          capacity: 12,
          amenities: [],
          status: 'ACTIVE',
        }),
      );
    await admin.agent
      .patch(target)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ status: 'INACTIVE' })
      .expect(200)
      .expect(({ body }) => expect(body.status).toBe('INACTIVE'));
    await member.agent.get(roomsPath).expect(200, {
      items: [],
      total: 0,
      page: 1,
      pageSize: 20,
    });
    await member.agent
      .get(target)
      .expect(200)
      .expect(({ body }) => expect(body.status).toBe('INACTIVE'));
    await admin.agent
      .get(roomsPath)
      .query({ status: 'INACTIVE' })
      .expect(200)
      .expect(({ body }) =>
        expect(body.items).toMatchObject([{ id: roomId, status: 'INACTIVE' }]),
      );
    await expect(
      prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }),
    ).resolves.toEqual(booking);

    await admin.agent
      .patch(target)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ status: 'ACTIVE' })
      .expect(200);
    await member.agent
      .get(roomsPath)
      .expect(200)
      .expect(({ body }) =>
        expect(body.items).toMatchObject([{ id: roomId, status: 'ACTIVE' }]),
      );
  });

  it('rejects invalid body and query fields, empty updates, and unknown room IDs', async () => {
    const { agent, csrfToken } = await signIn(adminEmail);
    const created = await agent
      .post(roomsPath)
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'Room', location: 'Floor 1', capacity: 1 })
      .expect(201);
    expect(created.body.amenities).toEqual([]);
    const target = `${roomsPath}/${created.body.id}`;

    await agent
      .post(roomsPath)
      .set('X-CSRF-Token', csrfToken)
      .send({
        name: ' ',
        location: 'Invalid\0floor',
        capacity: 0,
        amenities: [' '],
        status: 'INACTIVE',
      })
      .expect(400)
      .expect(({ body }) =>
        expect(body.fieldErrors).toMatchObject({
          name: expect.any(Array),
          location: expect.any(Array),
          capacity: expect.any(Array),
          amenities: expect.any(Array),
          status: expect.any(Array),
        }),
      );
    await agent
      .patch(target)
      .set('X-CSRF-Token', csrfToken)
      .send({
        name: null,
        capacity: 2_147_483_648,
        amenities: null,
        status: null,
      })
      .expect(400)
      .expect(({ body }) =>
        expect(body.fieldErrors).toMatchObject({
          name: expect.any(Array),
          capacity: expect.any(Array),
          amenities: expect.any(Array),
          status: expect.any(Array),
        }),
      );
    await agent
      .patch(target)
      .set('X-CSRF-Token', csrfToken)
      .send({})
      .expect(400);
    await agent
      .get(roomsPath)
      .query({
        page: 0,
        pageSize: 101,
        minCapacity: '1.5',
        amenities: ' ',
        status: 'UNKNOWN',
      })
      .expect(400)
      .expect(({ body }) =>
        expect(body.fieldErrors).toMatchObject({
          page: expect.any(Array),
          pageSize: expect.any(Array),
          minCapacity: expect.any(Array),
          amenities: expect.any(Array),
          status: expect.any(Array),
        }),
      );

    await agent.get(`${roomsPath}/invalid`).expect(400);
    const missing = `${roomsPath}/${randomUUID()}`;
    await agent.get(missing).expect(404);
    await agent
      .patch(missing)
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'Updated' })
      .expect(404);
    await agent.get(target).expect(200, created.body);
  });

  it('documents room filters and separate read and write security requirements', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/api/openapi.json')
      .expect(200);

    expect(body.paths[roomsPath]).toMatchObject({
      get: {
        security: [{ session: [] }],
        parameters: expect.arrayContaining(
          [
            'page',
            'pageSize',
            'name',
            'location',
            'minCapacity',
            'amenities',
            'status',
          ].map((name) =>
            expect.objectContaining({ name, in: 'query', required: false }),
          ),
        ),
      },
      post: {
        security: [{ session: [], csrf: [] }],
        responses: { 201: expect.any(Object), 403: expect.any(Object) },
      },
    });
    expect(body.paths[`${roomsPath}/{id}`]).toMatchObject({
      get: {
        security: [{ session: [] }],
        responses: { 404: expect.any(Object) },
      },
      patch: {
        security: [{ session: [], csrf: [] }],
        responses: { 403: expect.any(Object), 404: expect.any(Object) },
      },
    });
  });
});
