import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

const image = 'quay.io/keycloak/keycloak:26.8.4';
const name = `calendo-sso-test-${randomBytes(6).toString('hex')}`;
const adminPassword = randomBytes(24).toString('hex');
const userPassword = randomBytes(24).toString('hex');
const clientSecret = randomBytes(32).toString('hex');
const realm = 'calendo-sso-test';
const webPort = process.env.E2E_WEB_PORT ?? '3000';
const webOrigin = `http://127.0.0.1:${webPort}`;
const callbackUrl = `${webOrigin}/api/v1/auth/sso/callback`;

function docker(...args) {
  return execFileSync('docker', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

let started = false;
try {
  docker(
    'run',
    '-d',
    '--name',
    name,
    '-p',
    '127.0.0.1::8080',
    '-e',
    'KC_BOOTSTRAP_ADMIN_USERNAME=admin',
    '-e',
    `KC_BOOTSTRAP_ADMIN_PASSWORD=${adminPassword}`,
    image,
    'start-dev',
  );
  started = true;
  const port = docker('port', name, '8080/tcp').split(':').at(-1);
  const origin = `http://127.0.0.1:${port}`;
  const issuer = `${origin}/realms/${realm}`;
  let ready = false;
  for (let attempt = 0; attempt < 120; attempt++) {
    try {
      const response = await fetch(
        `${origin}/realms/master/.well-known/openid-configuration`,
        { signal: AbortSignal.timeout(2000) },
      );
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {
      // A fresh Keycloak container builds its configuration before opening HTTP.
    }
    await delay(1000);
  }
  if (!ready) {
    throw new Error('Keycloak did not become ready.');
  }
  const tokenResponse = await fetch(
    `${origin}/realms/master/protocol/openid-connect/token`,
    {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'password',
        client_id: 'admin-cli',
        username: 'admin',
        password: adminPassword,
      }),
    },
  );
  if (!tokenResponse.ok) {
    throw new Error(
      'Could not authenticate the disposable Keycloak administrator.',
    );
  }
  const { access_token: accessToken } = await tokenResponse.json();

  const users = [
    'unconnected',
    ...['desktop', 'mobile'].flatMap((project) =>
      Array.from({ length: 3 }, (_, retry) => `member-${project}-${retry}`),
    ),
  ];
  const response = await fetch(`${origin}/admin/realms`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      realm,
      enabled: true,
      registrationAllowed: false,
      clients: [
        {
          clientId: 'calendo',
          enabled: true,
          protocol: 'openid-connect',
          publicClient: false,
          secret: clientSecret,
          standardFlowEnabled: true,
          directAccessGrantsEnabled: false,
          implicitFlowEnabled: false,
          redirectUris: [callbackUrl],
          attributes: { 'pkce.code.challenge.method': 'S256' },
        },
      ],
      users: users.map((username) => ({
        username,
        enabled: true,
        emailVerified: true,
        email: `${username}@example.test`,
        firstName: 'Nguyễn',
        lastName: 'An',
        clientRoles: { account: ['manage-account', 'view-profile'] },
        credentials: [
          { type: 'password', value: userPassword, temporary: false },
        ],
      })),
    }),
  });
  if (!response.ok) {
    throw new Error('Could not provision the disposable Keycloak realm.');
  }
  console.log(
    'Keycloak ready; running isolated desktop/mobile SSO acceptance tests.',
  );
  execFileSync('pnpm', ['test:e2e', 'sso.spec.ts'], {
    cwd: new URL('../../../', import.meta.url),
    stdio: 'inherit',
    env: {
      ...process.env,
      E2E_SSO: 'true',
      E2E_SSO_ISSUER: issuer,
      E2E_SSO_CLIENT_SECRET: clientSecret,
      E2E_SSO_PASSWORD: userPassword,
    },
  });
} catch {
  // Child process errors can include client secrets in argument lists or provider responses.
  console.error(
    'SSO acceptance checks failed. See the browser report; provider credentials are intentionally omitted.',
  );
  process.exitCode = 1;
} finally {
  if (started) {
    docker('rm', '-f', name);
  }
}
