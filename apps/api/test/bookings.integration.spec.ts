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
const authPath = '/api/v1/auth';
const memberEmail = 'member@example.test';
const adminEmail = 'admin@example.test';
const password = 'booking integration test password';
const roomData = { name: 'Phòng họp', location: 'Tầng 2', capacity: 8 };

describe('booking writes', () => {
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
});
