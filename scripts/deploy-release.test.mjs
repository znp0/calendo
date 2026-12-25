import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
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
const workflow = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8');
const releaseId = `${'a'.repeat(40)}-123-1`;

// Execute the actual workflow shell block so tests cover the commands shipped to CD.
const job = workflow
  .split('\n  deploy:\n')[1]
  ?.split('\n  release-readiness:\n')[0];
assert.ok(job, 'The workflow must define its deploy job');
const run = job.split('        run: |\n')[1];
assert.ok(run, 'The deploy step must contain a Bash block');
const script = run
  .split('\n')
  .map((line) => line.slice(10))
  .join('\n');

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'calendo-deploy-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const bundle = join(directory, 'release-bundle');
  mkdirSync(bundle);
  mkdirSync(join(directory, 'bin'));
  writeFileSync(join(bundle, 'release.tar.gz'), 'test configuration bundle');
  writeFileSync(
    join(bundle, 'release.tar.gz.sha256'),
    execFileSync('sha256sum', ['release.tar.gz'], { cwd: bundle }),
  );
  for (const name of ['ssh', 'scp']) {
    writeFileSync(
      join(directory, 'bin', name),
      `#!/usr/bin/env node
import assert from 'node:assert/strict';
import { appendFileSync, readFileSync, statSync } from 'node:fs';
const args = process.argv.slice(2);
const key = args[args.indexOf('-i') + 1];
const knownHosts = args.find((arg) => arg.startsWith('UserKnownHostsFile=')).slice('UserKnownHostsFile='.length);
assert.equal(statSync(key).mode & 0o777, 0o600);
assert.equal(statSync(knownHosts).mode & 0o777, 0o600);
assert.equal(readFileSync(key, 'utf8'), process.env.SSH_PRIVATE_KEY + '\\n');
assert.equal(readFileSync(knownHosts, 'utf8'), process.env.SSH_KNOWN_HOSTS + '\\n');
appendFileSync(process.env.SSH_COMMANDS, JSON.stringify({ name: '${name}', args, key, knownHosts }) + '\\n');
if (process.env.FAIL_STAGE === 'transfer' && '${name}' === 'scp') process.exit(1);
if (process.env.FAIL_STAGE === 'connect' && '${name}' === 'ssh') process.exit(255);
if (process.env.FAIL_STAGE === 'deploy' && args.at(-1).startsWith('/srv/calendo/bin/deploy.sh ')) process.exit(1);
`,
      { mode: 0o700 },
    );
  }
  const commands = join(directory, 'ssh-commands.jsonl');
  return {
    directory,
    bundle,
    run(overrides = {}) {
      return spawnSync('bash', ['-c', script], {
        cwd: directory,
        encoding: 'utf8',
        env: {
          ...process.env,
          PATH: `${join(directory, 'bin')}${delimiter}${process.env.PATH}`,
          SSH_COMMANDS: commands,
          RELEASE_ID: releaseId,
          SSH_HOST: 'vm.example.test',
          SSH_USER: 'calendo-deploy',
          SSH_PORT: '2222',
          SSH_PRIVATE_KEY: 'fixture-private-key',
          SSH_KNOWN_HOSTS: 'fixture-verified-host-key',
          FAIL_STAGE: '',
          ...overrides,
        },
      });
    },
    commands() {
      if (!existsSync(commands)) {
        return [];
      }
      return readFileSync(commands, 'utf8').trim().split('\n').map(JSON.parse);
    },
  };
}

test('deploy is gated by publish, main push, and explicit enablement', () => {
  assert.match(job, /needs: \[publish\]/);
  assert.match(
    job,
    /if: github\.event_name == 'push' && github\.ref == 'refs\/heads\/main' && vars\.PRODUCTION_DEPLOY_ENABLED == 'true'/,
  );
  assert.match(job, /environment: production/);
  assert.match(
    job,
    /group: calendo-production-deploy\n\s+cancel-in-progress: false/,
  );
  assert.match(job, /permissions:\n\s+contents: read/);
  assert.match(
    job,
    /uses: actions\/download-artifact@v4\n\s+with:\n\s+name: release-bundle/,
  );
  assert.doesNotMatch(
    job,
    /actions\/checkout|packages: write|docker (?:build|load|pull)|tested-images/,
  );
});

test('transfers only configuration and deploys using a verified host key', (t) => {
  const context = fixture(t);
  const result = context.run();
  assert.equal(result.status, 0, result.stderr || result.error?.message);
  const commands = context.commands();
  assert.deepEqual(
    commands.map((command) => command.name),
    ['ssh', 'scp', 'ssh'],
  );
  assert.equal(
    commands[0].args.at(-1),
    `install -d -m 0700 /srv/calendo/incoming/${releaseId}`,
  );
  assert.deepEqual(commands[1].args.slice(-3), [
    'release-bundle/release.tar.gz',
    'release-bundle/release.tar.gz.sha256',
    `calendo-deploy@vm.example.test:/srv/calendo/incoming/${releaseId}/`,
  ]);
  assert.equal(
    commands[2].args.at(-1),
    `/srv/calendo/bin/deploy.sh ${releaseId}`,
  );
  for (const command of commands) {
    assert.ok(command.args.includes('StrictHostKeyChecking=yes'));
    assert.ok(command.args.includes('GlobalKnownHostsFile=/dev/null'));
    assert.ok(command.args.includes('BatchMode=yes'));
    assert.ok(command.args.includes('IdentitiesOnly=yes'));
    assert.ok(command.args.includes('ForwardAgent=no'));
    assert.ok(command.args.includes('ClearAllForwardings=yes'));
    const port = command.args.indexOf(command.name === 'ssh' ? '-p' : '-P');
    assert.equal(command.args[port + 1], '2222');
    assert.equal(
      existsSync(command.key),
      false,
      'The temporary private key must be removed',
    );
    assert.equal(
      existsSync(command.knownHosts),
      false,
      'The temporary host keys must be removed',
    );
  }
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /fixture-private-key|fixture-verified-host-key/,
  );
});

test('formats an IPv6 address for SCP without changing the SSH endpoint', (t) => {
  const context = fixture(t);
  const result = context.run({ SSH_HOST: '2001:db8::123' });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
  const commands = context.commands();
  assert.equal(commands[0].args.at(-2), 'calendo-deploy@2001:db8::123');
  assert.equal(
    commands[1].args.at(-1),
    `calendo-deploy@[2001:db8::123]:/srv/calendo/incoming/${releaseId}/`,
  );
});

test('rejects missing credentials and invalid arguments before making a connection', (t) => {
  const context = fixture(t);
  for (const overrides of [
    { RELEASE_ID: 'invalid; command' },
    { SSH_HOST: '' },
    { SSH_HOST: '-oProxyCommand=command' },
    { SSH_HOST: 'vm.example.test command' },
    { SSH_USER: '' },
    { SSH_USER: '-oProxyCommand=command' },
    { SSH_PORT: '' },
    { SSH_PORT: '0' },
    { SSH_PORT: '65536' },
    { SSH_PORT: '22; command' },
    { SSH_PRIVATE_KEY: '' },
    { SSH_KNOWN_HOSTS: '' },
  ]) {
    const result = context.run(overrides);
    assert.notEqual(result.status, 0, JSON.stringify(overrides));
  }
  assert.deepEqual(context.commands(), []);
});

test('rejects a corrupted bundle before making a connection', (t) => {
  const context = fixture(t);
  writeFileSync(join(context.bundle, 'release.tar.gz'), 'corrupted bundle');
  const result = context.run();
  assert.notEqual(result.status, 0);
  assert.deepEqual(context.commands(), []);
});

for (const [stage, expected] of [
  ['connect', ['ssh']],
  ['transfer', ['ssh', 'scp']],
  ['deploy', ['ssh', 'scp', 'ssh']],
]) {
  test(`reports ${stage} failure, stops subsequent commands, and removes credentials`, (t) => {
    const context = fixture(t);
    const result = context.run({ FAIL_STAGE: stage });
    assert.notEqual(result.status, 0);
    const commands = context.commands();
    assert.deepEqual(
      commands.map((command) => command.name),
      expected,
    );
    for (const command of commands) {
      assert.equal(existsSync(command.key), false);
      assert.equal(existsSync(command.knownHosts), false);
    }
    assert.doesNotMatch(
      result.stdout + result.stderr,
      /fixture-private-key|fixture-verified-host-key/,
    );
  });
}
