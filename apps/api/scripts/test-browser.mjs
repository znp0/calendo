import 'reflect-metadata';

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

import { Client } from 'pg';

import { validateEnvironment } from '../dist/config/environment.js';
import { hashPassword } from '../dist/modules/auth/password.js';
import { PrismaService } from '../dist/modules/prisma/prisma.service.js';
import { getTestDatabaseUrl } from '../test/support/test-database.ts';

if (existsSync('.env')) {
  loadEnvFile('.env');
}

const connectionString = getTestDatabaseUrl(process.env);
const schema = `calendo_browser_${randomUUID().replaceAll('-', '')}`;
const database = new URL(connectionString);
database.searchParams.set('schema', schema);
const databaseUrl = database.toString();
const password = 'disposable browser test password';
const roomFixtureName = (index) =>
  `Z Room ${String(index + 1).padStart(2, '0')}`;
const client = new Client({ connectionString, connectionTimeoutMillis: 5000 });
await client.connect();

try {
  execFileSync('pnpm', ['db:migrate'], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'inherit',
  });

  const prisma = new PrismaService(
    validateEnvironment({
      NODE_ENV: 'test',
      DATABASE_URL: databaseUrl,
      SESSION_SECRET: 'disposable-playwright-session-secret',
    }),
  );
  try {
    const passwordHash = await hashPassword(password);
    const users = await prisma.user.createManyAndReturn({
      select: { id: true, email: true },
      data: [
        {
          name: 'Workspace Admin',
          email: 'admin@example.test',
          role: 'ADMIN',
          passwordHash,
        },
        ...['desktop', 'mobile'].flatMap((project) =>
          Array.from({ length: 3 }, (_, retry) => ({
            name: 'Nguyễn An',
            email: `member-${project}-${retry}@example.test`,
            passwordHash,
          })),
        ),
        {
          name: 'Trần Bình',
          email: 'booking-member@example.test',
          passwordHash,
        },
        {
          name: 'Lê Hà',
          email: 'booking-colleague@example.test',
          passwordHash,
        },
        ...Array.from({ length: 15 }, (_, index) => ({
          name: `Z Pagination ${String(index + 1).padStart(2, '0')}`,
          email: `page-fixture-${index + 1}@example.test`,
          passwordHash,
        })),
      ],
    });
    const discoveryRoom = {
      location: 'Tầng 5',
      capacity: 8,
      amenities: ['Whiteboard', 'Camera, microphone'],
    };
    const rooms = await prisma.room.createManyAndReturn({
      select: { id: true, name: true, status: true },
      data: [
        ...Array.from({ length: 21 }, (_, index) => ({
          name: roomFixtureName(index),
          location: 'Tầng 12',
          capacity: 12,
        })),
        { ...discoveryRoom, name: 'Phòng họp Nguyễn Huệ' },
        { ...discoveryRoom, name: 'Phòng họp Nguyễn Huệ nhỏ', capacity: 4 },
        {
          ...discoveryRoom,
          name: 'Phòng họp Nguyễn Huệ tầng 6',
          location: 'Tầng 6',
        },
        {
          ...discoveryRoom,
          name: 'Phòng họp Nguyễn Huệ phụ',
          amenities: ['Whiteboard'],
        },
        {
          ...discoveryRoom,
          id: '6f20b23a-130e-4e7d-b768-a61dd8125d49',
          name: 'Phòng họp Nguyễn Huệ cũ',
          status: 'INACTIVE',
        },
      ],
    });
    const sourceRoom = rooms.find(({ name }) => name === roomFixtureName(0));
    const inactiveRoom = rooms.find(({ status }) => status === 'INACTIVE');
    const organizers = users.filter(({ email }) => email.startsWith('member-'));
    const now = new Date();

    await prisma.booking.createMany({
      data: organizers.flatMap(({ id, email }, index) => {
        const suffix = email.slice('member-'.length, email.indexOf('@'));
        const startsAt = new Date(now);
        startsAt.setUTCDate(now.getUTCDate() + 7 + index);
        startsAt.setUTCHours(16, 30, 0, 0);
        const past = new Date(now);
        past.setUTCDate(now.getUTCDate() - 7 - index);

        return [
          {
            title: `Họp dự án ${suffix}`,
            organizerId: id,
            roomId: sourceRoom.id,
            startsAt,
            endsAt: new Date(startsAt.getTime() + 45 * 60_000),
          },
          {
            title: `Họp đã qua ${suffix}`,
            organizerId: id,
            roomId: inactiveRoom.id,
            startsAt: past,
            endsAt: new Date(past.getTime() + 45 * 60_000),
          },
        ];
      }),
    });
  } finally {
    await prisma.$disconnect();
  }

  try {
    execFileSync(
      'pnpm',
      [
        '--filter',
        '@calendo/web',
        'exec',
        'playwright',
        'test',
        ...process.argv.slice(2),
      ],
      {
        env: {
          ...process.env,
          E2E_DATABASE_URL: databaseUrl,
          E2E_INITIAL_PASSWORD: password,
        },
        stdio: 'inherit',
      },
    );
  } catch (error) {
    if (error && typeof error.status === 'number') {
      process.exitCode = error.status;
    } else {
      throw error;
    }
  }
} finally {
  try {
    await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  } finally {
    await client.end();
  }
}
