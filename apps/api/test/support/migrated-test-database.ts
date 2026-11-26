import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';

import { Client } from 'pg';

import { getTestDatabaseUrl } from '@test/support/test-database';

const run = promisify(execFile);

interface MigratedTestDatabase {
  databaseUrl: string;
  close: () => Promise<void>;
}

export async function migrateTestDatabase(): Promise<MigratedTestDatabase> {
  const connectionString = getTestDatabaseUrl(process.env);
  const schema = `calendo_test_${randomUUID().replaceAll('-', '')}`;
  const target = new URL(connectionString);
  target.searchParams.set('schema', schema);
  const databaseUrl = target.toString();

  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 5000,
  });
  await client.connect();

  async function close(): Promise<void> {
    try {
      await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    } finally {
      await client.end();
    }
  }

  try {
    await run('pnpm', ['db:migrate'], {
      env: { ...process.env, DATABASE_URL: databaseUrl },
      timeout: 12_000,
    });
  } catch (error) {
    await close();
    throw error;
  }

  return { databaseUrl, close };
}
