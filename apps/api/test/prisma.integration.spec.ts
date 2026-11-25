import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';

import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Client } from 'pg';
import request from 'supertest';

import { createApp } from '../src/app.js';
import { validateEnvironment } from '../src/config/environment.js';
import { PrismaService } from '../src/modules/prisma/prisma.service.js';
import { getTestDatabaseUrl } from './support/test-database.js';

const run = promisify(execFile);

describe('Prisma migrations', () => {
  const schema = `calendo_test_${randomUUID().replaceAll('-', '')}`;
  let cleanupClient: Client | undefined;
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const connectionString = getTestDatabaseUrl(process.env);
    const target = new URL(connectionString);
    target.searchParams.set('schema', schema);
    const databaseUrl = target.toString();

    const client = new Client({
      connectionString,
      connectionTimeoutMillis: 5000,
    });
    await client.connect();
    cleanupClient = client;

    await run('pnpm', ['db:migrate'], {
      env: { ...process.env, DATABASE_URL: databaseUrl },
      timeout: 12_000,
    });

    app = await createApp(
      validateEnvironment({ NODE_ENV: 'test', DATABASE_URL: databaseUrl }),
      false,
    );
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      try {
        await cleanupClient?.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      } finally {
        await cleanupClient?.end();
      }
    }
  });

  it('reports readiness against the migrated database', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({ status: 'ok', service: 'calendo-api' });
      });
  });

  it('round-trips bookings in UTC and preserves their room and organizer', async () => {
    const organizer = await prisma.user.create({
      data: {
        name: 'Nguyễn An',
        email: 'an@example.test',
        passwordHash: 'fixture-hash',
      },
    });
    const room = await prisma.room.create({
      data: { name: 'Phòng họp', location: 'Floor 3', capacity: 6 },
    });

    const booking = await prisma.booking.create({
      data: {
        title: 'Project meeting',
        organizerId: organizer.id,
        roomId: room.id,
        startsAt: new Date('2030-01-01T09:00:00+07:00'),
        endsAt: new Date('2030-01-01T10:00:00+07:00'),
      },
    });

    expect(booking.startsAt.toISOString()).toBe('2030-01-01T02:00:00.000Z');
    expect(booking.endsAt.toISOString()).toBe('2030-01-01T03:00:00.000Z');
    expect(booking.status).toBe('CONFIRMED');
    expect(organizer.role).toBe('MEMBER');
    expect(room.amenities).toEqual([]);

    await prisma.user.update({
      where: { id: organizer.id },
      data: { status: 'INACTIVE' },
    });
    await prisma.room.update({
      where: { id: room.id },
      data: { status: 'INACTIVE' },
    });
    await expect(
      prisma.booking.findUnique({
        where: { id: booking.id },
        include: { room: true, organizer: true },
      }),
    ).resolves.toMatchObject({
      room: { id: room.id, status: 'INACTIVE' },
      organizer: { id: organizer.id, status: 'INACTIVE' },
    });
    await expect(
      prisma.room.delete({ where: { id: room.id } }),
    ).rejects.toMatchObject({ code: 'P2003' });
    await expect(
      prisma.user.delete({ where: { id: organizer.id } }),
    ).rejects.toMatchObject({ code: 'P2003' });
  });

  it('requires normalized, unique emails at the database level', async () => {
    const data = {
      name: 'Test Member',
      email: 'member@example.test',
      passwordHash: 'fixture-hash',
    };
    await prisma.user.create({ data });

    await expect(prisma.user.create({ data })).rejects.toMatchObject({
      code: 'P2002',
    });
    await expect(
      prisma.user.create({ data: { ...data, email: ' Member@example.test ' } }),
    ).rejects.toThrow('users_email_normalized_check');
  });

  it('persists session payloads and expiry timestamps', async () => {
    const session = {
      sid: 'test-session',
      sess: { cookie: { httpOnly: true }, userId: randomUUID() },
      expire: new Date('2030-01-01T18:00:00+07:00'),
    };
    await prisma.session.create({ data: session });
    await expect(
      prisma.session.findUnique({ where: { sid: session.sid } }),
    ).resolves.toEqual(session);
  });

  it.each([0, -1])('rejects a room capacity of %i', async (capacity) => {
    await expect(
      prisma.room.create({
        data: { name: 'Invalid room', location: 'Floor 3', capacity },
      }),
    ).rejects.toThrow('rooms_capacity_positive_check');
  });

  describe('booking integrity', () => {
    const roomData = { name: 'Meeting room', location: 'Floor 3', capacity: 6 };
    const startsAt = new Date('2030-01-01T02:00:00Z');
    const endsAt = new Date('2030-01-01T03:00:00Z');
    let organizerId: string;
    let roomId: string;

    beforeAll(async () => {
      const organizer = await prisma.user.create({
        data: {
          name: 'Booking Organizer',
          email: 'organizer@example.test',
          passwordHash: 'fixture-hash',
        },
      });
      organizerId = organizer.id;
    });

    beforeEach(async () => {
      const room = await prisma.room.create({ data: roomData });
      roomId = room.id;
    });

    it.each([startsAt, new Date('2030-01-01T01:00:00Z')])(
      'rejects a booking ending at %s when it starts at 02:00 UTC',
      async (invalidEnd) => {
        await expect(
          prisma.booking.create({
            data: {
              title: 'Invalid booking',
              organizerId,
              roomId,
              startsAt,
              endsAt: invalidEnd,
            },
          }),
        ).rejects.toThrow('bookings_time_range_check');
      },
    );

    it('rejects overlapping writes and allows adjacent bookings and bookings in other rooms', async () => {
      const data = { title: 'Meeting', organizerId, roomId, startsAt, endsAt };
      await prisma.booking.create({ data });
      const overlappingStart = new Date('2030-01-01T09:30:00+07:00');
      const laterEnd = new Date('2030-01-01T04:00:00Z');

      await expect(
        prisma.booking.create({
          data: { ...data, startsAt: overlappingStart, endsAt: laterEnd },
        }),
      ).rejects.toThrow('bookings_confirmed_no_overlap_excl');

      const adjacent = await prisma.booking.create({
        data: { ...data, startsAt: endsAt, endsAt: laterEnd },
      });
      await expect(
        prisma.booking.update({
          where: { id: adjacent.id },
          data: { startsAt: overlappingStart },
        }),
      ).rejects.toThrow('bookings_confirmed_no_overlap_excl');

      const otherRoom = await prisma.room.create({
        data: { ...roomData, name: 'Other room' },
      });
      await expect(
        prisma.booking.create({ data: { ...data, roomId: otherRoom.id } }),
      ).resolves.toMatchObject({ roomId: otherRoom.id, status: 'CONFIRMED' });
    });

    it('reuses a cancelled booking’s slot and retains the cancelled record', async () => {
      const data = { title: 'Meeting', organizerId, roomId, startsAt, endsAt };
      const original = await prisma.booking.create({ data });
      await prisma.booking.update({
        where: { id: original.id },
        data: { status: 'CANCELLED' },
      });
      const replacement = await prisma.booking.create({ data });

      expect(replacement).toMatchObject({
        startsAt,
        endsAt,
        status: 'CONFIRMED',
      });
      expect(replacement.id).not.toBe(original.id);
      await expect(
        prisma.booking.findUnique({ where: { id: original.id } }),
      ).resolves.toMatchObject({ status: 'CANCELLED' });
    });
  });
});
