import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';

const sha = process.env.GITHUB_SHA ?? '';
const runId = process.env.GITHUB_RUN_ID ?? '';
const attempt = process.env.GITHUB_RUN_ATTEMPT ?? '';
const repository = (process.env.GITHUB_REPOSITORY ?? '').toLowerCase();

assert.match(sha, /^[0-9a-f]{40}$/);
assert.match(runId, /^[0-9]+$/);
assert.match(attempt, /^[0-9]+$/);
assert.match(repository, /^[a-z0-9-]+\/[a-z0-9_.-]+$/);

const releaseId = `${sha}-${runId}-${attempt}`;
const images = {};

for (const service of ['api', 'web', 'migrate']) {
  const name = `ghcr.io/${repository}-${service}`;
  const reference = `${name}:${releaseId}`;

  execFileSync('docker', [
    'tag',
    `calendo-tested-${service}:${sha}`,
    reference,
  ]);

  execFileSync('docker', ['push', reference], {
    stdio: 'inherit',
    timeout: 600_000,
  });

  const digests = JSON.parse(
    execFileSync(
      'docker',
      ['image', 'inspect', '--format', '{{json .RepoDigests}}', reference],
      { encoding: 'utf8' },
    ),
  );
  const digest = digests.find((value) => value.startsWith(`${name}@sha256:`));

  assert.ok(digest, `Missing registry digest for ${service}`);
  assert.match(digest, /@sha256:[0-9a-f]{64}$/);

  images[service] = digest;
}

const environment = {
  ...process.env,
  CALENDO_DOMAIN: 'release-config.example.test',
  TLS_ISSUER: 'internal',
  POSTGRES_USER: 'release_placeholder',
  POSTGRES_PASSWORD: 'release_placeholder',
  POSTGRES_DB: 'release_placeholder',
  DATABASE_URL:
    'postgresql://release_placeholder:release_placeholder@postgres:5432/release_placeholder',
  SESSION_SECRET: 'release-placeholder-with-at-least-32-bytes',
  HTTP_PORT: '80',
  HTTPS_PORT: '443',
};
const config = JSON.parse(
  execFileSync(
    'docker',
    [
      'compose',
      '--env-file',
      '/dev/null',
      '-f',
      'compose.production.yaml',
      'config',
      '--format',
      'json',
      // Keep VM variables and escaped container variables intact, including SSO.
      '--no-interpolate',
      '--no-path-resolution',
    ],
    { env: environment, encoding: 'utf8' },
  ),
);

for (const service of ['api', 'web', 'migrate']) {
  delete config.services[service].build;
  config.services[service].image = images[service];
}

delete config['x-api-environment'];

assert.equal(config.name, 'calendo-production');
assert.ok(
  Object.values(config.services).every(
    (service) => !service.build && service.image,
  ),
);

mkdirSync('.artifacts/release-config/deploy', { recursive: true });
mkdirSync('.artifacts/release-bundle', { recursive: true });
writeFileSync(
  '.artifacts/release-config/compose.json',
  JSON.stringify(config, null, 2) + '\n',
);
writeFileSync(
  '.artifacts/release-config/manifest.json',
  JSON.stringify({ releaseId, sha, platform: 'linux/amd64', images }, null, 2) +
    '\n',
);

copyFileSync('deploy/Caddyfile', '.artifacts/release-config/deploy/Caddyfile');
copyFileSync(
  'deploy/compose.tailscale.yaml',
  '.artifacts/release-config/deploy/compose.tailscale.yaml',
);
execFileSync(
  'docker',
  [
    'compose',
    '--env-file',
    '/dev/null',
    '-f',
    '.artifacts/release-config/compose.json',
    'config',
    '--quiet',
  ],
  { env: environment, stdio: 'inherit' },
);
execFileSync('tar', [
  '-czf',
  '.artifacts/release-bundle/release.tar.gz',
  '-C',
  '.artifacts/release-config',
  'compose.json',
  'deploy/Caddyfile',
  'deploy/compose.tailscale.yaml',
  'manifest.json',
]);
writeFileSync(
  '.artifacts/release-bundle/release.tar.gz.sha256',
  execFileSync('sha256sum', ['release.tar.gz'], {
    cwd: '.artifacts/release-bundle',
    encoding: 'utf8',
  }),
);
console.log(`Release bundle ready: ${releaseId}`);
