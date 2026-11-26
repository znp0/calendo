import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';
import { verify } from 'argon2';

import { validateEnvironment } from '@/config/environment';
import { AdminBootstrapService } from '@/modules/admin/admin-bootstrap.service';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { migrateTestDatabase } from '@test/support/migrated-test-database';
import { testSessionSecret } from '@test/support/test-session';

const run = promisify(execFile);
const credentials = {
  name: 'Nguyễn An',
  email: 'admin@example.test',
  password: '  first admin test passphrase  ',
};

it('requires an interactive terminal for first-admin setup', async () => {
  const execution = run(
    process.execPath,
    ['dist/modules/admin/bootstrap-admin.js'],
    { timeout: 5000 },
  );
  execution.child.stdin?.end(JSON.stringify(credentials));

  await expect(execution).rejects.toMatchObject({
    code: 1,
    stdout: '',
    stderr:
      'Run bootstrap:admin in an interactive terminal without arguments.\n',
  });
});

describe('first-admin bootstrap service', () => {
  let database: Awaited<ReturnType<typeof migrateTestDatabase>>;
  let prisma: PrismaService;
  let bootstrap: AdminBootstrapService;

  beforeAll(async () => {
    database = await migrateTestDatabase();
    prisma = new PrismaService(
      validateEnvironment({
        NODE_ENV: 'test',
        DATABASE_URL: database.databaseUrl,
        SESSION_SECRET: testSessionSecret,
      }),
    );
    await prisma.$connect();
    bootstrap = new AdminBootstrapService(prisma);
  });

  beforeEach(async () => {
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    try {
      await prisma?.$disconnect();
    } finally {
      await database?.close();
    }
  });

  it('creates one active admin and preserves the original account on reruns', async () => {
    await expect(bootstrap.createFirstAdmin(credentials)).resolves.toBe(
      'created',
    );

    const admin = await prisma.user.findFirstOrThrow();
    expect(admin).toMatchObject({
      name: 'Nguyễn An',
      email: 'admin@example.test',
      role: 'ADMIN',
      status: 'ACTIVE',
      passwordHash: expect.stringMatching(/^\$argon2id\$/),
    });
    await expect(
      verify(admin.passwordHash, credentials.password),
    ).resolves.toBe(true);

    const replacement = {
      ...credentials,
      name: 'Replacement',
      password: 'replacement test passphrase',
    };
    for (const email of [credentials.email, 'another-admin@example.test']) {
      await expect(
        bootstrap.createFirstAdmin({ ...replacement, email }),
      ).resolves.toBe('admin-exists');
    }

    expect(await prisma.user.findMany()).toEqual([admin]);
  });

  it('declines to overwrite a member with the same email', async () => {
    const member = await prisma.user.create({
      data: {
        name: 'Member',
        email: 'admin@example.test',
        passwordHash: 'fixture-hash',
      },
    });

    await expect(bootstrap.createFirstAdmin(credentials)).resolves.toBe(
      'email-in-use',
    );
    expect(await prisma.user.findMany()).toEqual([member]);
  });

  it('allows only one of two concurrent first-admin attempts to create an account', async () => {
    const results = await Promise.all([
      bootstrap.createFirstAdmin(credentials),
      bootstrap.createFirstAdmin({
        ...credentials,
        email: 'another-admin@example.test',
      }),
    ]);

    expect(results.sort()).toEqual(['admin-exists', 'created']);
    expect(await prisma.user.count({ where: { role: 'ADMIN' } })).toBe(1);
  });
});
