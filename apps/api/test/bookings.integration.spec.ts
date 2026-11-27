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

import type { Prisma } from '@/generated/prisma/client';
import { hashPassword } from '@/modules/auth/password';
import type { CreateBookingDto } from '@/modules/bookings/dto/create-booking.dto';
import type { UpdateBookingDto } from '@/modules/bookings/dto/update-booking.dto';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { migrateTestDatabase } from '@test/support/migrated-test-database';
import { createTestApp } from '@test/support/test-app';
import { testSessionSecret } from '@test/support/test-session';

const bookingsPath = '/api/v1/bookings';
const roomsPath = '/api/v1/rooms';
const authPath = '/api/v1/auth';
const memberEmail = 'member@example.test';
const adminEmail = 'admin@example.test';
const password = 'booking integration test password';
const roomData = { name: 'Phòng họp', location: 'Tầng 2', capacity: 8 };

describe('booking writes and queries', () => {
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
    const csrfToken = login.body.csrfToken as string;

    return {
      agent,
      create: (data: CreateBookingDto) =>
        agent.post(bookingsPath).set('X-CSRF-Token', csrfToken).send(data),
      update: (id: string, data: UpdateBookingDto) =>
        agent
          .patch(`${bookingsPath}/${id}`)
          .set('X-CSRF-Token', csrfToken)
          .send(data),
      cancel: (id: string) =>
        agent
          .post(`${bookingsPath}/${id}/cancel`)
          .set('X-CSRF-Token', csrfToken),
    };
  }

  function reserve(
    overrides: Partial<Prisma.BookingUncheckedCreateInput> = {},
  ) {
    return prisma.booking.create({
      data: {
        title: booking.title,
        roomId: booking.roomId,
        organizerId: memberId,
        startsAt: new Date(booking.startsAt),
        endsAt: new Date(booking.endsAt),
        ...overrides,
      },
    });
  }

  async function waitForBlockedRequest(tx: Prisma.TransactionClient) {
    const [{ pid }] = await tx.$queryRaw<[{ pid: number }]>`
      SELECT pg_backend_pid() AS pid
    `;
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline) {
      const [{ blocked }] = await prisma.$queryRaw<[{ blocked: boolean }]>`
        SELECT EXISTS (
          SELECT FROM pg_stat_activity
          WHERE ${pid}::integer = ANY(pg_blocking_pids(pid))
        ) AS blocked
      `;
      if (blocked) {
        return;
      }
    }
    throw new Error('The request did not wait for the in-flight transaction.');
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
      const creation = create(booking).then((response) => response);
      await waitForBlockedRequest(tx);
      return { creation };
    });

    const response = await creation;
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('ROOM_INACTIVE');
    await expect(prisma.booking.count()).resolves.toBe(0);
  });

  it('requires a session and CSRF and denies changes by other members', async () => {
    const original = await reserve({ organizerId: adminId });
    const path = `${bookingsPath}/${original.id}`;
    const change = { title: 'Updated meeting' };
    const guest = request(app.getHttpServer());
    await guest.patch(path).send(change).expect(401);
    await guest.post(`${path}/cancel`).expect(401);

    const member = await signIn();
    await member.agent
      .patch(path)
      .send(change)
      .expect(403)
      .expect(({ body }) => {
        expect(body.code).toBe('INVALID_CSRF_TOKEN');
      });
    await member.agent
      .post(`${path}/cancel`)
      .expect(403)
      .expect(({ body }) => {
        expect(body.code).toBe('INVALID_CSRF_TOKEN');
      });
    await member.update(original.id, change).expect(403);
    await member.cancel(original.id).expect(403);
    await expect(
      prisma.booking.findUnique({ where: { id: original.id } }),
    ).resolves.toEqual(original);
  });

  it('allows the organizer and an admin to edit and cancel upcoming bookings', async () => {
    const original = await reserve();
    const room = await prisma.room.create({ data: roomData });
    const member = await signIn();
    const admin = await signIn(adminEmail);
    const changes = {
      roomId: room.id,
      startsAt: `${day}T12:00:00+07:00`,
      endsAt: `${day}T13:00:00+07:00`,
    };

    await member
      .update(original.id, changes)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          id: original.id,
          organizerId: memberId,
          roomId: room.id,
          startsAt: `${day}T05:00:00.000Z`,
          endsAt: `${day}T06:00:00.000Z`,
          status: 'CONFIRMED',
        });
      });
    await admin
      .update(original.id, { title: ' Renamed meeting ' })
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          title: 'Renamed meeting',
          roomId: room.id,
          organizerId: memberId,
        });
      });
    await admin
      .cancel(original.id)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          id: original.id,
          status: 'CANCELLED',
          organizerId: memberId,
        });
      });

    // The move released the original room, and cancellation released the destination slot.
    await member.create(booking).expect(201);
    const { body: replacement } = await member
      .create({ ...booking, ...changes })
      .expect(201);
    await member.cancel(replacement.id as string).expect(200);
    await expect(
      prisma.booking.findUnique({ where: { id: original.id } }),
    ).resolves.toMatchObject({
      title: 'Renamed meeting',
      roomId: room.id,
      status: 'CANCELLED',
    });
  });

  it('rejects invalid edits and reports missing bookings and rooms', async () => {
    const original = await reserve();
    const { update, cancel } = await signIn();
    await update('invalid-id', { title: 'Updated meeting' }).expect(400);
    await cancel('invalid-id').expect(400);
    await update(randomUUID(), { title: 'Updated meeting' }).expect(404);
    await cancel(randomUUID()).expect(404);
    await update(original.id, { roomId: randomUUID() }).expect(404);

    for (const changes of [
      {},
      { title: null },
      { status: 'CANCELLED', title: 'Updated meeting' },
    ]) {
      await update(original.id, changes as UpdateBookingDto).expect(400);
    }
    await update(original.id, { endsAt: booking.startsAt })
      .expect(400)
      .expect(({ body }) => {
        expect(body.fieldErrors.endsAt).toEqual(expect.any(Array));
      });
    await update(original.id, {
      startsAt: new Date(Date.now() - 60_000).toISOString(),
    })
      .expect(400)
      .expect(({ body }) => {
        expect(body.fieldErrors.startsAt).toEqual(expect.any(Array));
      });
    await expect(
      prisma.booking.findUnique({ where: { id: original.id } }),
    ).resolves.toEqual(original);
  });

  it('preserves started and cancelled bookings when further writes are attempted', async () => {
    const started = await reserve({ startsAt: new Date(Date.now() - 60_000) });
    const cancelled = await reserve({ status: 'CANCELLED' });
    const admin = await signIn(adminEmail);

    for (const [record, code] of [
      [started, 'BOOKING_STARTED'],
      [cancelled, 'BOOKING_CANCELLED'],
    ] as const) {
      await admin
        .update(record.id, { title: 'Updated meeting' })
        .expect(409)
        .expect(({ body }) => {
          expect(body.code).toBe(code);
        });
      await admin
        .cancel(record.id)
        .expect(409)
        .expect(({ body }) => {
          expect(body.code).toBe(code);
        });
      await expect(
        prisma.booking.findUnique({ where: { id: record.id } }),
      ).resolves.toEqual(record);
    }
  });

  it('rejects a move to an occupied slot and rolls back the entire edit', async () => {
    const original = await reserve();
    const room = await prisma.room.create({ data: roomData });
    const other = await reserve({ roomId: room.id });
    const member = await signIn();

    await member
      .update(original.id, { roomId: room.id, title: 'Conflicting change' })
      .expect(409)
      .expect(({ body }) => {
        expect(body.code).toBe('BOOKING_CONFLICT');
      });
    await expect(
      prisma.booking.findUnique({ where: { id: original.id } }),
    ).resolves.toEqual(original);
    await expect(
      prisma.booking.findUnique({ where: { id: other.id } }),
    ).resolves.toEqual(other);
  });

  it('uses the committed room status when deactivation races with a move', async () => {
    const original = await reserve();
    const destination = await prisma.room.create({ data: roomData });
    const member = await signIn();
    const { editing } = await prisma.$transaction(async (tx) => {
      await tx.room.update({
        where: { id: destination.id },
        data: { status: 'INACTIVE' },
      });
      const editing = member
        .update(original.id, { roomId: destination.id })
        .then((response) => response);
      await waitForBlockedRequest(tx);
      return { editing };
    });

    const response = await editing;
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('ROOM_INACTIVE');
    await expect(
      prisma.booking.findUnique({ where: { id: original.id } }),
    ).resolves.toEqual(original);

    await prisma.room.update({
      where: { id: original.roomId },
      data: { status: 'INACTIVE' },
    });
    await member
      .update(original.id, { endsAt: `${day}T04:00:00Z` })
      .expect(409)
      .expect(({ body }) => {
        expect(body.code).toBe('ROOM_INACTIVE');
      });
    await member.update(original.id, { title: 'Renamed meeting' }).expect(200);
    await member.cancel(original.id).expect(200);
  });

  it('rechecks the latest schedule when edits overlap on the same booking', async () => {
    const original = await reserve();
    const member = await signIn();
    // Each change would be valid alone, but applying both would reverse the time range.
    const responses = await Promise.all([
      member.update(original.id, { startsAt: `${day}T02:40:00Z` }),
      member.update(original.id, { endsAt: `${day}T02:20:00Z` }),
    ]);
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 400]);
    expect(responses.find(({ status }) => status === 400)?.body).toMatchObject({
      code: 'VALIDATION_ERROR',
    });
  });

  it('serializes opposing room moves without deadlocking', async () => {
    const otherRoom = await prisma.room.create({ data: roomData });
    const first = await reserve();
    const second = await reserve({
      roomId: otherRoom.id,
      startsAt: new Date(`${day}T03:00:00Z`),
      endsAt: new Date(`${day}T04:00:00Z`),
    });
    const { update } = await signIn();

    await Promise.all([
      update(first.id, { roomId: otherRoom.id }).expect(200),
      update(second.id, { roomId: first.roomId }).expect(200),
    ]);
    await expect(
      prisma.booking.findUnique({ where: { id: first.id } }),
    ).resolves.toMatchObject({ roomId: otherRoom.id });
    await expect(
      prisma.booking.findUnique({ where: { id: second.id } }),
    ).resolves.toMatchObject({ roomId: first.roomId });
  });

  it('keeps a reservation cancelled when an edit races with cancellation', async () => {
    const original = await reserve();
    const member = await signIn();
    const admin = await signIn(adminEmail);
    const [edited, cancelled] = await Promise.all([
      member.update(original.id, { title: 'Updated meeting' }),
      admin.cancel(original.id),
    ]);

    expect(cancelled.status).toBe(200);
    if (edited.status === 200) {
      expect(cancelled.body.title).toBe('Updated meeting');
    } else {
      expect(edited.status).toBe(409);
      expect(edited.body.code).toBe('BOOKING_CANCELLED');
      expect(cancelled.body.title).toBe(original.title);
    }
    await expect(
      prisma.booking.findUnique({ where: { id: original.id } }),
    ).resolves.toMatchObject({
      title: cancelled.body.title,
      status: 'CANCELLED',
    });
    await member.create(booking).expect(201);
  });

  it('defaults to personal bookings and only lets admins list across the organization', async () => {
    const own = await reserve();
    const otherRoom = await prisma.room.create({
      data: { ...roomData, name: 'Other room' },
    });
    const other = await reserve({ roomId: otherRoom.id, organizerId: adminId });
    await prisma.room.update({
      where: { id: own.roomId },
      data: { status: 'INACTIVE' },
    });

    const guest = request(app.getHttpServer());
    await guest.get(bookingsPath).expect(401);
    const { agent: member } = await signIn();
    const { agent: admin } = await signIn(adminEmail);

    await member
      .get(bookingsPath)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          page: 1,
          pageSize: 20,
          total: 1,
          items: [
            expect.objectContaining({
              id: own.id,
              organizer: { id: memberId, name: 'Member' },
              room: {
                id: own.roomId,
                name: roomData.name,
                location: roomData.location,
              },
            }),
          ],
        });
      });
    await member.get(bookingsPath).query({ scope: 'ALL' }).expect(403);
    await member.get(bookingsPath).query({ organizerId: adminId }).expect(200, {
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
    });
    await admin
      .get(bookingsPath)
      .expect(200)
      .expect(({ body }) => {
        expect(body.total).toBe(1);
        expect(body.items).toMatchObject([{ id: other.id }]);
      });

    await prisma.user.update({
      where: { id: memberId },
      data: { status: 'INACTIVE' },
    });
    await admin
      .get(bookingsPath)
      .query({ scope: 'ALL' })
      .expect(200)
      .expect(({ body }) => {
        expect(body.total).toBe(2);
      });
    await admin
      .get(bookingsPath)
      .query({ scope: 'ALL', roomId: own.roomId, organizerId: memberId })
      .expect(200)
      .expect(({ body }) => {
        expect(body.total).toBe(1);
        expect(body.items).toMatchObject([
          { id: own.id, organizer: { name: 'Member' } },
        ]);
      });
  });

  it('paginates upcoming, past, and cancelled personal bookings', async () => {
    const later = await reserve({
      startsAt: new Date(`${day}T03:00:00Z`),
      endsAt: new Date(`${day}T04:00:00Z`),
    });
    const next = await reserve();
    const cancelled = await reserve({ status: 'CANCELLED' });
    const past = await reserve({
      startsAt: new Date(Date.now() - 120_000),
      endsAt: new Date(Date.now() - 60_000),
    });
    const running = await reserve({
      startsAt: past.endsAt,
      endsAt: new Date(Date.now() + 60_000),
    });
    const { agent } = await signIn();

    for (const [index, item] of [next, later].entries()) {
      await agent
        .get(bookingsPath)
        .query({ view: 'UPCOMING', page: index + 1, pageSize: 1 })
        .expect(200)
        .expect(({ body }) => {
          expect(body).toMatchObject({
            page: index + 1,
            pageSize: 1,
            total: 2,
            items: [{ id: item.id }],
          });
        });
    }
    await agent
      .get(bookingsPath)
      .query({ view: 'UPCOMING', page: 3, pageSize: 1 })
      .expect(200, {
        page: 3,
        pageSize: 1,
        total: 2,
        items: [],
      });
    await agent
      .get(bookingsPath)
      .query({ view: 'PAST' })
      .expect(200)
      .expect(({ body }) => {
        expect(body.items).toMatchObject([{ id: running.id }, { id: past.id }]);
      });
    await agent
      .get(bookingsPath)
      .query({ view: 'CANCELLED' })
      .expect(200)
      .expect(({ body }) => {
        expect(body.items).toMatchObject([
          { id: cancelled.id, status: 'CANCELLED' },
        ]);
      });
    for (const query of [
      { view: 'UNKNOWN' },
      { scope: 'UNKNOWN' },
      { pageSize: 101 },
      { roomId: 'invalid' },
    ]) {
      await agent.get(bookingsPath).query(query).expect(400);
    }
  });

  it('shows cross-midnight reservations in both calendar days and excludes boundary-only and cancelled bookings', async () => {
    const previousDay = new Date(Date.parse(day) - 86_400_000)
      .toISOString()
      .slice(0, 10);
    const nextDay = new Date(Date.parse(day) + 86_400_000)
      .toISOString()
      .slice(0, 10);
    const midnight = new Date(`${day}T00:00:00+07:00`);
    const rangeEnd = new Date(`${nextDay}T00:00:00+07:00`);
    const boundary = await reserve({
      startsAt: new Date(`${previousDay}T23:00:00+07:00`),
      endsAt: new Date(`${previousDay}T23:30:00+07:00`),
    });
    const crossing = await reserve({
      startsAt: boundary.endsAt,
      endsAt: new Date(`${day}T00:30:00+07:00`),
    });
    await reserve({
      startsAt: rangeEnd,
      endsAt: new Date(`${nextDay}T01:00:00+07:00`),
    });
    await reserve({ status: 'CANCELLED' });
    await prisma.room.update({
      where: { id: booking.roomId },
      data: { status: 'INACTIVE' },
    });
    const otherRoom = await prisma.room.create({
      data: { ...roomData, name: 'Phòng họp thứ hai' },
    });
    const concurrent = await reserve({
      roomId: otherRoom.id,
      organizerId: adminId,
      startsAt: midnight,
      endsAt: new Date(`${day}T01:00:00+07:00`),
    });

    const path = `${roomsPath}/${booking.roomId}/calendar`;
    const allRoomsPath = `${roomsPath}/calendar`;
    const query = {
      startsAt: `${day}T00:00:00+07:00`,
      endsAt: `${nextDay}T00:00:00+07:00`,
    };
    await request(app.getHttpServer()).get(path).query(query).expect(401);
    await request(app.getHttpServer())
      .get(allRoomsPath)
      .query(query)
      .expect(401);
    const { agent } = await signIn();
    await agent
      .get(path)
      .query(query)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          roomId: booking.roomId,
          startsAt: midnight.toISOString(),
          endsAt: rangeEnd.toISOString(),
          items: [
            {
              id: crossing.id,
              startsAt: crossing.startsAt.toISOString(),
              endsAt: crossing.endsAt.toISOString(),
            },
          ],
        });
      });
    await agent
      .get(allRoomsPath)
      .query(query)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          startsAt: midnight.toISOString(),
          endsAt: rangeEnd.toISOString(),
          items: [
            {
              id: crossing.id,
              room: { id: booking.roomId, name: roomData.name },
            },
            {
              id: concurrent.id,
              room: { id: otherRoom.id, name: otherRoom.name },
              organizer: { id: adminId, name: 'Admin' },
            },
          ],
        });
      });
    await agent
      .get(path)
      .query({
        startsAt: `${previousDay}T00:00:00+07:00`,
        endsAt: query.startsAt,
      })
      .expect(200)
      .expect(({ body }) => {
        expect(body.items).toMatchObject([
          { id: boundary.id },
          { id: crossing.id },
        ]);
      });
    await agent
      .get(path)
      .query({ startsAt: boundary.endsAt.toISOString(), endsAt: query.endsAt })
      .expect(200)
      .expect(({ body }) => {
        expect(body.items).toMatchObject([{ id: crossing.id }]);
      });
    await agent
      .get(`${roomsPath}/${randomUUID()}/calendar`)
      .query(query)
      .expect(404);

    const overLimit = new Date(
      midnight.getTime() + 31 * 86_400_000 + 1,
    ).toISOString();
    for (const invalid of [
      { startsAt: query.startsAt },
      { ...query, startsAt: `${day}T00:00:00` },
      { ...query, endsAt: query.startsAt },
      { ...query, endsAt: overLimit },
    ]) {
      await agent.get(path).query(invalid).expect(400);
      await agent.get(allRoomsPath).query(invalid).expect(400);
    }
  });

  it('keeps booking lists, calendars, and room availability in sync through create, move, and cancel', async () => {
    const roomDataWithFilters = {
      ...roomData,
      capacity: 10,
      amenities: ['Projector', 'Board'],
    };
    const first = await prisma.room.update({
      where: { id: booking.roomId },
      data: { ...roomDataWithFilters, name: 'Calendar Room A' },
    });
    const second = await prisma.room.create({
      data: { ...roomDataWithFilters, name: 'Calendar Room B' },
    });
    await prisma.room.createMany({
      data: [
        {
          ...roomDataWithFilters,
          name: 'Calendar Room inactive',
          status: 'INACTIVE',
        },
        { ...roomDataWithFilters, name: 'Calendar Room small', capacity: 2 },
        {
          ...roomDataWithFilters,
          name: 'Calendar Room without board',
          amenities: ['Projector'],
        },
      ],
    });
    await reserve({
      organizerId: adminId,
      startsAt: new Date(booking.endsAt),
      endsAt: new Date(`${day}T04:00:00Z`),
    });

    const { agent, create, update, cancel } = await signIn();
    const range = { startsAt: booking.startsAt, endsAt: booking.endsAt };
    const filters = {
      ...range,
      name: 'calendar room',
      location: roomData.location,
      minCapacity: 8,
      amenities: ['Board', 'Projector'],
      status: 'ALL',
    };
    const assertAvailable = async (ids: string[]) => {
      await agent
        .get(roomsPath)
        .query(filters)
        .expect(200)
        .expect(({ body }) => {
          expect(body.total).toBe(ids.length);
          expect(body.items).toMatchObject(ids.map((id) => ({ id })));
        });
    };
    const assertCalendar = async (roomId: string, ids: string[]) => {
      await agent
        .get(`${roomsPath}/${roomId}/calendar`)
        .query(range)
        .expect(200)
        .expect(({ body }) => {
          expect(body.items).toMatchObject(ids.map((id) => ({ id })));
        });
    };

    for (const invalid of [
      { startsAt: range.startsAt },
      { endsAt: range.endsAt },
      { ...range, endsAt: range.startsAt },
      { ...range, startsAt: `${day}T09:00:00` },
    ]) {
      await agent.get(roomsPath).query(invalid).expect(400);
    }
    await assertAvailable([first.id, second.id]);
    const { body: created } = await create(booking).expect(201);
    const id = created.id as string;
    await assertAvailable([second.id]);
    await assertCalendar(first.id, [id]);
    await agent
      .get(bookingsPath)
      .query({ view: 'UPCOMING' })
      .expect(200)
      .expect(({ body }) => {
        expect(body.items).toMatchObject([{ id, roomId: first.id }]);
      });

    await update(id, { roomId: second.id }).expect(200);
    await assertAvailable([first.id]);
    await assertCalendar(first.id, []);
    await assertCalendar(second.id, [id]);
    await agent
      .get(bookingsPath)
      .query({ view: 'UPCOMING' })
      .expect(200)
      .expect(({ body }) => {
        expect(body.items).toMatchObject([{ id, roomId: second.id }]);
      });

    await cancel(id).expect(200);
    await assertAvailable([first.id, second.id]);
    await assertCalendar(second.id, []);
    await agent
      .get(bookingsPath)
      .query({ view: 'CANCELLED' })
      .expect(200)
      .expect(({ body }) => {
        expect(body.items).toMatchObject([
          { id, roomId: second.id, status: 'CANCELLED' },
        ]);
      });
  });
});
