import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { Client } from 'pg';

import { getTestDatabaseUrl } from '@test/support/test-database';

describe('isolated PostgreSQL harness', () => {
  const schema = `calendo_test_${randomUUID().replaceAll('-', '')}`;
  let client: Client;
  let schemaCreated = false;

  beforeAll(async () => {
    client = new Client({
      connectionString: getTestDatabaseUrl(process.env),
      connectionTimeoutMillis: 5000,
    });
    await client.connect();
    await client.query(`CREATE SCHEMA "${schema}"`);
    schemaCreated = true;
    await client.query(`SET search_path TO "${schema}"`);
    await client.query("SET TIME ZONE 'UTC'");
    await client.query(
      'CREATE TABLE harness_events (id integer PRIMARY KEY, starts_at timestamptz NOT NULL)',
    );
  });

  afterAll(async () => {
    try {
      if (schemaCreated) {
        await client.query(`DROP SCHEMA "${schema}" CASCADE`);
      }
    } finally {
      await client?.end();
    }
  });

  it('uses its own schema and round-trips offset timestamps as UTC', async () => {
    const result = await client.query<{ starts_at: Date; schema: string }>(
      'INSERT INTO harness_events (id, starts_at) VALUES ($1, $2) RETURNING starts_at, current_schema() AS schema',
      [1, '2030-01-01T09:00:00+07:00'],
    );

    expect(result.rows[0]?.schema).toBe(schema);
    expect(result.rows[0]?.starts_at.toISOString()).toBe(
      '2030-01-01T02:00:00.000Z',
    );
  });

  it('rolls back a failed unit of work without leaving writes behind', async () => {
    await client.query('BEGIN');

    try {
      await client.query(
        'INSERT INTO harness_events (id, starts_at) VALUES (2, CURRENT_TIMESTAMP)',
      );
      await expect(
        client.query(
          'INSERT INTO harness_events (id, starts_at) VALUES (2, CURRENT_TIMESTAMP)',
        ),
      ).rejects.toMatchObject({ code: '23505' });
    } finally {
      await client.query('ROLLBACK');
    }

    const result = await client.query<{ count: string }>(
      'SELECT count(*) FROM harness_events WHERE id = 2',
    );

    expect(result.rows[0]?.count).toBe('0');
  });
});
