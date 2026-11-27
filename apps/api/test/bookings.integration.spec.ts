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
import type { CreateBookingDto } from '@/modules/bookings/dto/create-booking.dto';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { migrateTestDatabase } from '@test/support/migrated-test-database';
import { createTestApp } from '@test/support/test-app';
import { testSessionSecret } from '@test/support/test-session';

const bookingsPath = '/api/v1/bookings';
const authPath = '/api/v1/auth';
const memberEmail = 'member@example.test';
const adminEmail = 'admin@example.test';
const password = 'booking integration test password';
const roomData = { name: 'Phòng họp', location: 'Tầng 2', capacity: 8 };

describe('booking creation', () => {
  let database: Awaited<ReturnType<typeof migrateTestDatabase>>;
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let passwordHash: string;
  let memberId: string;
  let adminId: string;
  let booking: CreateBookingDto;
  let day: string;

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
    const member = await prisma.user.create({
      data: { name: 'Member', email: memberEmail, passwordHash },
    });
    const admin = await prisma.user.create({
      data: { name: 'Admin', email: adminEmail, role: 'ADMIN', passwordHash },
    });
    memberId = member.id;
    adminId = admin.id;

    const room = await prisma.room.create({ data: roomData });
    day = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    booking = {
      title: 'Họp dự án',
      roomId: room.id,
      startsAt: `${day}T09:00:00+07:00`,
      endsAt: `${day}T10:00:00+07:00`,
    };
  });

  afterEach(async () => {
    await app?.close();
  });

  afterAll(async () => {
    await database?.close();
  });

  async function signIn(email = memberEmail) {
    const agent = request.agent(app.getHttpServer());
    const csrf = await agent.get(`${authPath}/csrf`).expect(200);
    const login = await agent
      .post(`${authPath}/login`)
      .set('X-CSRF-Token', csrf.body.csrfToken as string)
      .send({ email, password })
      .expect(200);

    return {
      agent,
      create: (data: CreateBookingDto) =>
        agent
          .post(bookingsPath)
          .set('X-CSRF-Token', login.body.csrfToken as string)
          .send(data),
    };
  }

  it('requires an active session and CSRF and rejects a supplied organizer', async () => {
    await request(app.getHttpServer())
      .post(bookingsPath)
      .send(booking)
      .expect(401);

    const { agent, create } = await signIn();
    await agent
      .post(bookingsPath)
      .send(booking)
      .expect(403)
      .expect(({ body }) => {
        expect(body.code).toBe('INVALID_CSRF_TOKEN');
      });
    const spoofed = { ...booking, organizerId: adminId };
    await create(spoofed)
      .expect(400)
      .expect(({ body }) => {
        expect(body.fieldErrors.organizerId).toEqual(expect.any(Array));
      });

    await prisma.user.update({
      where: { id: memberId },
      data: { status: 'INACTIVE' },
    });
    await create(booking).expect(401);
    await expect(prisma.booking.count()).resolves.toBe(0);
  });

  it('returns a confirmed booking with UTC timestamps and the signed-in organizer', async () => {
    const { create } = await signIn();
    const { body } = await create({
      ...booking,
      title: ` ${booking.title} `,
    }).expect(201);

    expect(body).toEqual({
      id: expect.any(String),
      title: booking.title,
      roomId: booking.roomId,
      organizerId: memberId,
      startsAt: `${day}T02:00:00.000Z`,
      endsAt: `${day}T03:00:00.000Z`,
      status: 'CONFIRMED',
      createdAt: expect.stringMatching(/Z$/u),
      updatedAt: expect.stringMatching(/Z$/u),
    });
    await expect(
      prisma.booking.count({
        where: { organizerId: memberId, roomId: booking.roomId },
      }),
    ).resolves.toBe(1);
  });

  it('validates title, room identifier, explicit offsets, calendar dates, and future time ranges', async () => {
    const { create } = await signIn();
    const invalid: Array<[keyof CreateBookingDto, Partial<CreateBookingDto>]> =
      [
        ['title', { title: ' ' }],
        ['title', { title: 'a'.repeat(129) }],
        ['title', { title: 'Meeting\0' }],
        ['roomId', { roomId: 'invalid' }],
        ['startsAt', { startsAt: `${day}T09:00:00` }],
        ['startsAt', { startsAt: `${day}T09:00:00+24:00` }],
        ['startsAt', { startsAt: `${day.slice(0, 4)}-02-30T09:00:00+07:00` }],
        ['endsAt', { endsAt: day }],
        ['endsAt', { endsAt: `${day}T02:00:00Z` }],
        ['endsAt', { endsAt: `${day}T01:59:59Z` }],
        ['startsAt', { startsAt: new Date(Date.now() - 60_000).toISOString() }],
      ];

    for (const [field, changes] of invalid) {
      await create({ ...booking, ...changes })
        .expect(400)
        .expect(({ body }) => {
          expect(body.code).toBe('VALIDATION_ERROR');
          expect(body.fieldErrors[field]).toEqual(expect.any(Array));
        });
    }
    await expect(prisma.booking.count()).resolves.toBe(0);
  });

  it('rejects missing and inactive rooms for administrators as well', async () => {
    const { create } = await signIn(adminEmail);
    await create({ ...booking, roomId: randomUUID() }).expect(404);

    await prisma.room.update({
      where: { id: booking.roomId },
      data: { status: 'INACTIVE' },
    });
    await create(booking)
      .expect(409)
      .expect(({ body }) => {
        expect(body.code).toBe('ROOM_INACTIVE');
      });
    await expect(prisma.booking.count()).resolves.toBe(0);
  });

  it('creates exactly one reservation for simultaneous overlapping requests', async () => {
    const member = await signIn();
    const admin = await signIn(adminEmail);
    const [memberResponse, adminResponse] = await Promise.all([
      member.create(booking),
      admin.create({
        ...booking,
        startsAt: `${day}T02:30:00Z`,
        endsAt: `${day}T03:30:00Z`,
      }),
    ]);

    const memberWon = memberResponse.status === 201;
    const [created, conflict] = memberWon
      ? [memberResponse, adminResponse]
      : [adminResponse, memberResponse];
    expect(created.status).toBe(201);
    expect(conflict.status).toBe(409);
    expect(conflict.body).toMatchObject({ code: 'BOOKING_CONFLICT' });
    const stored = await prisma.booking.findMany();
    expect(stored).toEqual([
      expect.objectContaining({
        id: created.body.id,
        roomId: booking.roomId,
        organizerId: memberWon ? memberId : adminId,
        status: 'CONFIRMED',
      }),
    ]);
  });

  it('accepts simultaneous adjacent slots and the same time in a different room', async () => {
    const otherRoom = await prisma.room.create({ data: roomData });
    const member = await signIn();
    const admin = await signIn(adminEmail);

    await Promise.all([
      member.create(booking).expect(201),
      admin
        .create({
          ...booking,
          startsAt: `${day}T03:00:00Z`,
          endsAt: `${day}T04:00:00Z`,
        })
        .expect(201),
      admin.create({ ...booking, roomId: otherRoom.id }).expect(201),
    ]);
    await expect(prisma.booking.count()).resolves.toBe(3);
  });

  it('waits for an in-flight room deactivation and uses the committed room status', async () => {
    const { create } = await signIn();
    const { creation } = await prisma.$transaction(async (tx) => {
      await tx.room.update({
        where: { id: booking.roomId },
        data: { status: 'INACTIVE' },
      });
      const [{ pid }] = await tx.$queryRaw<[{ pid: number }]>`
        SELECT pg_backend_pid() AS pid
      `;
      const creation = create(booking).then((response) => response);

      // Wait for the request to reach the locked row before committing the deactivation.
      const deadline = Date.now() + 3000;
      while (Date.now() < deadline) {
        const [{ blocked }] = await prisma.$queryRaw<[{ blocked: boolean }]>`
          SELECT EXISTS (
            SELECT FROM pg_stat_activity
            WHERE ${pid}::integer = ANY(pg_blocking_pids(pid))
          ) AS blocked
        `;
        if (blocked) {
          return { creation };
        }
      }
      throw new Error('Booking creation did not wait for room deactivation.');
    });

    const response = await creation;
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('ROOM_INACTIVE');
    await expect(prisma.booking.count()).resolves.toBe(0);
  });
});
