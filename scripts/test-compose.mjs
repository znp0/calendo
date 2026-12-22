import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { request } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = mkdtempSync(join(tmpdir(), 'calendo-compose-'));
// A new project name owns every resource this runner creates and removes.
const project = `calendo-smoke-${randomBytes(6).toString('hex')}`;
const databasePassword = randomBytes(24).toString('hex');
const password = randomBytes(24).toString('hex');
const email = 'compose-admin@example.test';
const environment = {
  ...process.env,
  CALENDO_DOMAIN: 'localhost',
  TLS_ISSUER: 'internal',
  POSTGRES_USER: 'calendo_smoke',
  POSTGRES_PASSWORD: databasePassword,
  POSTGRES_DB: 'calendo_smoke',
  DATABASE_URL: `postgresql://calendo_smoke:${databasePassword}@postgres:5432/calendo_smoke`,
  SESSION_SECRET: randomBytes(32).toString('hex'),
  HTTP_PORT: '127.0.0.1:0',
  HTTPS_PORT: '127.0.0.1:0',
};
const composeArguments = [
  'compose',
  '--env-file',
  '/dev/null',
  '--project-name',
  project,
  '--file',
  'compose.production.yaml',
];

function compose(args, options = {}) {
  return execFileSync('docker', [...composeArguments, ...args], {
    cwd: root,
    env: environment,
    encoding: 'utf8',
    timeout: 180_000,
    maxBuffer: 32 * 1024 * 1024,
    ...options,
  });
}

let origin;
let certificate;
let cookie;
let csrfToken;

async function http(path, { method = 'GET', body, csrf = true } = {}) {
  const payload = body === undefined ? undefined : JSON.stringify(body);
  const headers = {};
  if (cookie) {
    headers.Cookie = cookie;
  }
  if (csrf && csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  if (payload) {
    headers['Content-Type'] = 'application/json';
    headers['Content-Length'] = Buffer.byteLength(payload);
  }

  return new Promise((resolve, reject) => {
    const call = request(
      new URL(path, origin),
      { method, headers, ca: certificate, family: 4 },
      (response) => {
        let text = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => {
          text += chunk;
        });
        response.on('error', reject);
        response.on('end', () => {
          let data = text;
          if (response.headers['content-type']?.includes('application/json')) {
            try {
              data = JSON.parse(text);
            } catch {
              reject(new Error(`Invalid JSON from ${path}`));
              return;
            }
          }
          resolve({
            status: response.statusCode,
            headers: response.headers,
            data,
          });
        });
      },
    );
    call.setTimeout(10_000, () => call.destroy(new Error(`Timeout: ${path}`)));
    call.on('error', reject);
    call.end(payload);
  });
}

async function expectStatus(path, expected, options) {
  const result = await http(path, options);
  assert.equal(result.status, expected, `${options?.method ?? 'GET'} ${path}`);
  return result;
}

function acceptCookie(response) {
  const value = response.headers['set-cookie']?.find((item) =>
    item.startsWith('calendo.sid='),
  );
  assert.ok(value, 'A session cookie must be issued');
  assert.match(value, /; Secure/i);
  assert.match(value, /; HttpOnly/i);
  assert.match(value, /; SameSite=Lax/i);
  cookie = value.split(';')[0];
}

function connect() {
  const binding = compose(['port', 'caddy', '443']).trim();
  assert.match(binding, /^127\.0\.0\.1:\d+$/);
  origin = `https://localhost:${binding.split(':').at(-1)}`;
  const proxy = compose(['ps', '-q', 'caddy']).trim();
  execFileSync('docker', [
    'cp',
    `${proxy}:/data/caddy/pki/authorities/local/root.crt`,
    join(temporary, 'root.crt'),
  ]);
  certificate = readFileSync(join(temporary, 'root.crt'));
}

function diagnostics() {
  const directory = join(root, '.artifacts/compose-smoke');
  mkdirSync(directory, { recursive: true });
  for (const [name, args] of [
    ['status.txt', ['ps', '--all']],
    ['containers.log', ['logs', '--no-color', '--tail', '150']],
  ]) {
    try {
      const output = compose(args)
        .replaceAll(password, '[redacted]')
        .replaceAll(databasePassword, '[redacted]')
        .replaceAll(environment.SESSION_SECRET, '[redacted]');
      writeFileSync(join(directory, name), output);
    } catch {
      console.error(`Could not collect ${name}.`);
    }
  }
  console.error('Container diagnostics: .artifacts/compose-smoke/');
}

try {
  console.log(`Building production images for ${project}...`);
  compose(['build', '--pull'], { stdio: 'inherit', timeout: 900_000 });
  compose(['up', '--wait', '--wait-timeout', '150'], { stdio: 'inherit' });
  const migration = JSON.parse(
    compose(['ps', '--all', '--format', 'json', 'migrate']),
  );
  assert.equal(migration.State, 'exited');
  assert.equal(migration.ExitCode, 0, 'Fresh migrations must succeed');

  const seed = `
      import 'reflect-metadata';
      import { readFileSync } from 'node:fs';
      import { validateEnvironment } from './dist/config/environment.js';
      import { PrismaService } from './dist/modules/prisma/prisma.service.js';
      import { AdminBootstrapService } from './dist/modules/admin/admin-bootstrap.service.js';
      const prisma = new PrismaService(validateEnvironment(process.env));
      try {
        const credentials = JSON.parse(readFileSync(0, 'utf8'));
        const result = await new AdminBootstrapService(prisma).createFirstAdmin(credentials);
        if (result !== 'created') throw new Error('Expected a fresh database');
      } finally {
        await prisma.$disconnect();
      }
    `;
  compose(
    ['exec', '-T', 'api', 'node', '--input-type=module', '--eval', seed],
    {
      input: JSON.stringify({ name: 'Compose Admin', email, password }),
    },
  );

  connect();
  await expectStatus('/login', 200);
  await expectStatus('/api/v1/health/ready', 200);
  await expectStatus('/api/docs', 404);
  await expectStatus('/api/v1/auth/me', 401);
  const csrf = await expectStatus('/api/v1/auth/csrf', 200);
  csrfToken = csrf.data.csrfToken;
  acceptCookie(csrf);
  await expectStatus('/api/v1/auth/login', 403, {
    method: 'POST',
    body: { email, password },
    csrf: false,
  });
  const login = await expectStatus('/api/v1/auth/login', 200, {
    method: 'POST',
    body: { email, password },
  });
  const previousCookie = cookie;
  acceptCookie(login);
  assert.notEqual(cookie, previousCookie, 'Login must rotate the session');
  csrfToken = login.data.csrfToken;
  const room = await expectStatus('/api/v1/rooms', 201, {
    method: 'POST',
    body: { name: 'Compose room', location: 'Floor 1', capacity: 6 },
  });
  const startsAt = new Date(Date.now() + 86_400_000).toISOString();
  const endsAt = new Date(Date.now() + 90_000_000).toISOString();
  const body = {
    title: 'Compose smoke booking',
    roomId: room.data.id,
    startsAt,
    endsAt,
  };
  const booking = await expectStatus('/api/v1/bookings', 201, {
    method: 'POST',
    body,
  });
  const conflict = await expectStatus('/api/v1/bookings', 409, {
    method: 'POST',
    body,
  });
  assert.equal(conflict.data.code, 'BOOKING_CONFLICT');

  // Removing containers while preserving volumes checks both database and session persistence.
  compose(['down', '--timeout', '20'], { stdio: 'inherit' });
  compose(['up', '--wait', '--wait-timeout', '150'], { stdio: 'inherit' });
  connect();
  const user = await expectStatus('/api/v1/auth/me', 200);
  assert.equal(user.data.email, email);
  const bookings = await expectStatus('/api/v1/bookings', 200);
  assert.ok(bookings.data.items.some(({ id }) => id === booking.data.id));
  const cancelled = await expectStatus(
    `/api/v1/bookings/${booking.data.id}/cancel`,
    200,
    { method: 'POST' },
  );
  assert.equal(cancelled.data.status, 'CANCELLED');
  await expectStatus('/api/v1/bookings', 201, { method: 'POST', body });
  await expectStatus('/api/v1/auth/logout', 204, { method: 'POST' });
  await expectStatus('/api/v1/auth/me', 401);

  if (process.env.CALENDO_EXPORT_IMAGES === 'true') {
    const sha = process.env.GITHUB_SHA ?? '';
    assert.match(sha, /^[0-9a-f]{40}$/);
    const output = join(root, '.artifacts/tested-images');
    mkdirSync(output, { recursive: true });
    const references = [];

    for (const service of ['api', 'web', 'migrate']) {
      const container = compose(['ps', '--all', '--quiet', service]).trim();
      const image = execFileSync(
        'docker',
        ['inspect', '--format', '{{.Image}}', container],
        {
          encoding: 'utf8',
        },
      ).trim();
      const reference = `calendo-tested-${service}:${sha}`;
      execFileSync('docker', ['tag', image, reference]);
      references.push(reference);
    }

    execFileSync(
      'docker',
      ['save', '--output', join(output, 'images.tar'), ...references],
      {
        timeout: 300_000,
        stdio: 'inherit',
      },
    );
  }

  console.log(
    'Compose smoke passed: migrations, HTTPS, sessions, CSRF, bookings, conflicts, persistence, cancellation, and logout.',
  );
} catch (error) {
  // Avoid serializing child-process error objects, which can include fixture input.
  console.error(
    error instanceof Error ? error.message : 'Compose smoke failed.',
  );
  process.exitCode = 1;
  diagnostics();
} finally {
  try {
    compose(['down', '--volumes', '--remove-orphans', '--timeout', '20'], {
      stdio: 'inherit',
    });
  } catch {
    console.error(`Cleanup failed for isolated project ${project}.`);
    process.exitCode = 1;
  }
  rmSync(temporary, { recursive: true, force: true });
}
