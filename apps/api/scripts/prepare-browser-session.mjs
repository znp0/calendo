import { Client } from 'pg';

import { getTestDatabaseUrl } from '../test/support/test-database.ts';

const database = new URL(
  getTestDatabaseUrl({ TEST_DATABASE_URL: process.env.E2E_DATABASE_URL }),
);
const schema = database.searchParams.get('schema');
const csrfToken = process.env.E2E_SESSION_CSRF;
const [action, email] = process.argv.slice(2);

if (!schema || !/^calendo_browser_[a-f0-9]{32}$/.test(schema) || !csrfToken) {
  throw new Error('Expected an isolated Playwright schema and a CSRF token.');
}

const client = new Client({ connectionString: database.toString() });
await client.connect();

try {
  let result;
  if (action === 'assign' && email) {
    // The CSRF endpoint has already issued this session with the real cookie and expiry settings.
    result = await client.query(
      `UPDATE "${schema}".session AS session
       SET sess = (session.sess::jsonb || jsonb_build_object('userId', account.id, 'sessionVersion', account.session_version))::json
       FROM "${schema}".users AS account
       WHERE session.sess->>'csrfToken' = $1 AND session.sess->>'userId' IS NULL
         AND account.email = $2 AND account.status = 'ACTIVE'`,
      [csrfToken, email],
    );
  } else if (action === 'expire') {
    result = await client.query(
      `UPDATE "${schema}".session SET expire = to_timestamp(0)
       WHERE sess->>'csrfToken' = $1 AND sess->>'userId' IS NOT NULL`,
      [csrfToken],
    );
  } else {
    throw new Error('Expected a session fixture action.');
  }

  if (result.rowCount !== 1) {
    throw new Error('Expected one matching browser session.');
  }
} finally {
  await client.end();
}
