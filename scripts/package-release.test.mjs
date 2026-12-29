import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const docker = execFileSync('which', ['docker'], { encoding: 'utf8' }).trim();
const sha = 'a'.repeat(40);
const releaseId = `${sha}-123-2`;
const digest = 'b'.repeat(64);

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'calendo-release-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  mkdirSync(join(directory, 'bin'));
  mkdirSync(join(directory, 'deploy'));
  copyFileSync(
    join(root, 'compose.production.yaml'),
    join(directory, 'compose.production.yaml'),
  );
  copyFileSync(
    join(root, 'deploy/Caddyfile'),
    join(directory, 'deploy/Caddyfile'),
  );
  copyFileSync(
    join(root, 'deploy/compose.tailscale.yaml'),
    join(directory, 'deploy/compose.tailscale.yaml'),
  );

  // Registry operations are recorded; Compose parsing uses the real CLI without a daemon.
  writeFileSync(
    join(directory, 'bin/docker'),
    `#!/usr/bin/env node
import { appendFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const args = process.argv.slice(2);
appendFileSync(process.env.DOCKER_COMMANDS, JSON.stringify(args) + '\\n');
if (args[0] === 'compose') {
  const result = spawnSync(process.env.REAL_DOCKER, args, { stdio: 'inherit' });
  process.exit(result.status ?? 1);
}
if (args[0] === 'push' && process.env.FAIL_PUSH === 'true') process.exit(1);
if (args[0] === 'tag' || args[0] === 'push') process.exit(0);
if (args[0] === 'image' && args[1] === 'inspect') {
  const name = args.at(-1).split(':')[0];
  console.log(JSON.stringify(process.env.MISSING_DIGEST === 'true' ? [] : [name + '@sha256:${digest}']));
  process.exit(0);
}
throw new Error('Unexpected Docker operation: ' + JSON.stringify(args));
`,
    { mode: 0o700 },
  );

  const commands = join(directory, 'docker-commands.jsonl');
  const environment = {
    ...process.env,
    PATH: `${join(directory, 'bin')}${delimiter}${process.env.PATH}`,
    REAL_DOCKER: docker,
    DOCKER_COMMANDS: commands,
    GITHUB_SHA: sha,
    GITHUB_RUN_ID: '123',
    GITHUB_RUN_ATTEMPT: '2',
    GITHUB_REPOSITORY: 'Example/Calendo',
    COMPOSE_PROJECT_NAME: 'calendo-production',
    DATABASE_URL: 'ci-database-must-not-be-packaged',
    SESSION_SECRET: 'ci-session-must-not-be-packaged',
    SSO_ENABLED: 'true',
    SSO_CLIENT_SECRET: 'ci-sso-must-not-be-packaged',
  };

  return {
    directory,
    environment,
    run(overrides = {}) {
      return spawnSync(
        process.execPath,
        [join(root, 'scripts/package-release.mjs')],
        {
          cwd: directory,
          env: { ...environment, ...overrides },
          encoding: 'utf8',
        },
      );
    },
    commands() {
      if (!existsSync(commands)) {
        return [];
      }
      return readFileSync(commands, 'utf8').trim().split('\n').map(JSON.parse);
    },
  };
}

test('packages tested images and preserves VM configuration without CI secrets', (t) => {
  const context = fixture(t);
  // New Compose variables must survive packaging without a matching JavaScript mapping.
  appendFileSync(
    join(context.directory, 'compose.production.yaml'),
    '\nx-release-setting: ${RELEASE_SETTING:-default}\n',
  );
  const result = context.run({
    RELEASE_SETTING: 'ci-setting-must-not-be-packaged',
  });
  assert.equal(result.status, 0, result.stderr || result.error?.message);

  const bundle = join(context.directory, '.artifacts/release-bundle');
  execFileSync('sha256sum', ['--check', 'release.tar.gz.sha256'], {
    cwd: bundle,
  });
  assert.deepEqual(
    execFileSync('tar', ['-tzf', join(bundle, 'release.tar.gz')], {
      encoding: 'utf8',
    })
      .trim()
      .split('\n')
      .sort(),
    [
      'compose.json',
      'deploy/Caddyfile',
      'deploy/compose.tailscale.yaml',
      'manifest.json',
    ].sort(),
  );

  const extracted = join(context.directory, 'extracted');
  mkdirSync(extracted);
  execFileSync('tar', [
    '-xzf',
    join(bundle, 'release.tar.gz'),
    '-C',
    extracted,
  ]);
  const text = readFileSync(join(extracted, 'compose.json'), 'utf8');
  const config = JSON.parse(text);
  const manifest = JSON.parse(
    readFileSync(join(extracted, 'manifest.json'), 'utf8'),
  );
  assert.equal(manifest.releaseId, releaseId);
  assert.equal(manifest.sha, sha);
  assert.equal(manifest.platform, 'linux/amd64');
  assert.equal(config.name, 'calendo-production');
  assert.equal(config['x-release-setting'], '${RELEASE_SETTING:-default}');
  assert.equal(config['x-api-environment'], undefined);
  assert.doesNotMatch(text, /ci-.*must-not-be-packaged|release_placeholder/);
  assert.ok(
    Object.values(config.services).every(
      (service) => !service.build && service.image,
    ),
  );
  for (const service of ['api', 'web', 'migrate']) {
    const reference = `ghcr.io/example/calendo-${service}@sha256:${digest}`;
    assert.equal(manifest.images[service], reference);
    assert.equal(config.services[service].image, reference);
    assert.ok(
      context
        .commands()
        .some(
          (args) =>
            args[0] === 'tag' &&
            args[1] === `calendo-tested-${service}:${sha}` &&
            args[2] === `ghcr.io/example/calendo-${service}:${releaseId}`,
        ),
    );
    assert.ok(
      context
        .commands()
        .some(
          (args) =>
            args[0] === 'push' &&
            args[1] === `ghcr.io/example/calendo-${service}:${releaseId}`,
        ),
    );
  }
  assert.equal(
    readFileSync(join(extracted, 'deploy/Caddyfile'), 'utf8'),
    readFileSync(join(root, 'deploy/Caddyfile'), 'utf8'),
  );
  assert.equal(
    readFileSync(join(extracted, 'deploy/compose.tailscale.yaml'), 'utf8'),
    readFileSync(join(root, 'deploy/compose.tailscale.yaml'), 'utf8'),
  );

  const runtime = {
    ...context.environment,
    CALENDO_DOMAIN: 'calendo.vm.example',
    TLS_ISSUER: 'internal',
    POSTGRES_USER: 'vm_user',
    POSTGRES_PASSWORD: 'vm_password',
    POSTGRES_DB: 'vm_database',
    DATABASE_URL: 'postgresql://vm_user:vm_password@postgres:5432/vm_database',
    SESSION_SECRET: 'vm-session-secret-with-at-least-32-bytes',
    SSO_ENABLED: 'true',
    SSO_ISSUER: 'https://identity.vm.example/realms/calendo',
    SSO_CLIENT_ID: 'vm-client',
    SSO_CLIENT_SECRET: 'vm-sso-secret',
    SSO_CALLBACK_URL: 'https://calendo.vm.example/api/v1/auth/sso/callback',
    HTTP_PORT: '8080',
    HTTPS_PORT: '8443',
    RELEASE_SETTING: 'vm-setting',
  };
  const rendered = JSON.parse(
    execFileSync(
      docker,
      [
        'compose',
        '--env-file',
        '/dev/null',
        '-f',
        join(extracted, 'compose.json'),
        'config',
        '--format',
        'json',
      ],
      { env: runtime, encoding: 'utf8' },
    ),
  );
  for (const service of ['api', 'migrate']) {
    for (const key of [
      'DATABASE_URL',
      'SESSION_SECRET',
      'SSO_ENABLED',
      'SSO_ISSUER',
      'SSO_CLIENT_ID',
      'SSO_CLIENT_SECRET',
      'SSO_CALLBACK_URL',
    ]) {
      assert.equal(rendered.services[service].environment[key], runtime[key]);
    }
  }
  assert.equal(
    rendered.services.postgres.environment.POSTGRES_PASSWORD,
    runtime.POSTGRES_PASSWORD,
  );
  assert.equal(
    rendered.services.caddy.environment.CALENDO_DOMAIN,
    runtime.CALENDO_DOMAIN,
  );
  assert.deepEqual(
    rendered.services.caddy.ports.map((port) => port.published),
    ['8080', '8443'],
  );
  assert.equal(rendered['x-release-setting'], 'vm-setting');
  assert.equal(
    rendered.volumes['postgres-data'].name,
    'calendo-production_postgres-data',
  );
  assert.equal(
    rendered.services.caddy.volumes[0].source,
    join(extracted, 'deploy/Caddyfile'),
  );
  assert.match(
    config.services.postgres.healthcheck.test[1],
    /\$\$\{POSTGRES_USER\}/,
  );
  assert.match(
    rendered.services.postgres.healthcheck.test[1],
    /\$\$\{POSTGRES_USER\}/,
  );
});

test('rejects invalid release metadata before invoking Docker', (t) => {
  const context = fixture(t);
  for (const overrides of [
    { GITHUB_SHA: 'invalid' },
    { GITHUB_RUN_ID: '' },
    { GITHUB_RUN_ATTEMPT: 'invalid' },
    { GITHUB_REPOSITORY: '../invalid' },
  ]) {
    const result = context.run(overrides);
    assert.notEqual(result.status, 0);
  }
  assert.deepEqual(context.commands(), []);
  assert.equal(
    existsSync(
      join(context.directory, '.artifacts/release-bundle/release.tar.gz'),
    ),
    false,
  );
});

test('does not produce a release bundle when a registry digest is missing', (t) => {
  const context = fixture(t);
  const result = context.run({ MISSING_DIGEST: 'true' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Missing registry digest for api/);
  assert.equal(
    existsSync(
      join(context.directory, '.artifacts/release-bundle/release.tar.gz'),
    ),
    false,
  );
});

test('stops publishing and does not produce a bundle when a registry push fails', (t) => {
  const context = fixture(t);
  const result = context.run({ FAIL_PUSH: 'true' });
  assert.notEqual(result.status, 0);
  assert.deepEqual(
    context.commands().map((args) => args[0]),
    ['tag', 'push'],
  );
  assert.equal(
    existsSync(
      join(context.directory, '.artifacts/release-bundle/release.tar.gz'),
    ),
    false,
  );
});
