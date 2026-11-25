import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';

import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Client } from 'pg';
import request from 'supertest';

import { createApp } from '../src/app.js';
import { validateEnvironment } from '../src/config/environment.js';
import { PrismaService } from '../src/modules/prisma/prisma.service.js';
import { getTestDatabaseUrl } from './support/test-database.js';

const run = promisify(execFile);

describe('initial Prisma migrations', () => {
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
});
