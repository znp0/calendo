# 05 — Continuous integration

## Objectives and prerequisites

Complete guide 04. Understand what the existing checks prove, design missing release gates, and practice failure handling without editing Calendo's workflow. This guide prepares you for task 6.3; completing the exercise does not implement that task.

## Concepts

Continuous integration checks changes as they enter a shared codebase. A workflow responds to events, contains jobs, and runs ordered steps on runners. Jobs can use dependencies to control ordering. Files generally do not cross job boundaries unless transferred explicitly. A cache speeds up repeated work; an artifact preserves a result or diagnostic evidence. Neither should contain private credentials.

Calendo's current workflow installs frozen dependencies, runs formatting, lint, types, unit and integration tests, production builds, generated API type checks, and browser tests. It uses a disposable PostgreSQL service and uploads browser failure evidence. It does not currently build and boot the production Compose stack. Required branch checks must also be configured in repository rules; merely writing a job does not prevent merging.

A release gate should fail for an unhealthy stack, not only a compilation error. Test migrations against an empty isolated database to prove replay. For an upgrade, also test against a representative previous schema. A log line saying "started" is weaker evidence than a successful readiness request and authenticated booking flow.

## Exercise 5.1 — Explain the existing workflow

Working directory: repository root. Read the workflow and package scripts:

```bash
cd "$CALENDO_REPO"
cat .github/workflows/ci.yml
cat package.json
cat apps/api/package.json
cat apps/web/package.json
```

In your workbook, map each step to a failure it detects and one it cannot detect. Explain `permissions: contents: read`, the PostgreSQL service port mapping, `--frozen-lockfile`, the concurrency group, and `if: failure()`. Identify which checks require PostgreSQL or browser binaries. Success: explain why a passing TypeScript check does not prove production cookies work through Caddy.

## Exercise 5.2 — Rehearse a container gate locally

This complete script checks a lab stack and always attempts to capture diagnostics and remove containers. Run it after 4.3, before changing image variables in guide 06. It removes the lab's containers but retains its volumes. It does not replay migrations from an empty database; do that explicitly in the second part.

```bash
cat > "$LAB_ROOT/container-gate.sh" <<'SH'
#!/usr/bin/env bash
set -euo pipefail
source /tmp/calendo-learning/env.sh
mkdir -p "$LAB_ROOT/evidence"
finish() {
  result=$?
  trap - EXIT
  lcompose ps -a > "$LAB_ROOT/evidence/compose-ps.txt" 2>&1 || true
  lcompose logs --no-color --tail 100 > "$LAB_ROOT/evidence/compose.log" 2>&1 || true
  lcompose down || true
  exit "$result"
}
trap finish EXIT
lcompose config --quiet
lcompose up -d --wait --wait-timeout 180 --no-build
lcompose cp caddy:/data/caddy/pki/authorities/local/root.crt "$LAB_ROOT/root.crt"
labcurl https://localhost:18443/api/v1/health/ready > "$LAB_ROOT/evidence/readiness.json"
labcurl -o /dev/null https://localhost:18443/login
SH
bash "$LAB_ROOT/container-gate.sh"
printf 'gate exit=%s\n' "$?"
```

Expect exit 0 and evidence files. Inspect logs before sharing them: application payloads can contain private data even when configuration is not printed. Then rehearse migration replay against a new PostgreSQL instance. This separate project has no published ports and a temporary data filesystem:

```bash
cat > "$LAB_ROOT/migration-replay.yaml" <<'YAML'
services:
  postgres:
    image: postgres:18
    environment:
      POSTGRES_USER: learning
      POSTGRES_PASSWORD: learning-disposable-only
      POSTGRES_DB: learning
    tmpfs:
      - /var/lib/postgresql
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U learning -d learning']
      interval: 2s
      timeout: 3s
      retries: 30
  migrate:
    image: calendo-learning-migrate:v1
    environment:
      DATABASE_URL: postgresql://learning:learning-disposable-only@postgres:5432/learning
    depends_on:
      postgres:
        condition: service_healthy
YAML
docker compose -p calendo-learning-replay -f "$LAB_ROOT/migration-replay.yaml" up -d --wait postgres
docker compose -p calendo-learning-replay -f "$LAB_ROOT/migration-replay.yaml" run --rm migrate
printf 'migration exit=%s\n' "$?"
docker compose -p calendo-learning-replay -f "$LAB_ROOT/migration-replay.yaml" exec -T postgres \
  psql -U learning -d learning -c 'SELECT migration_name, finished_at FROM "_prisma_migrations" ORDER BY migration_name;'
docker compose -p calendo-learning-replay -f "$LAB_ROOT/migration-replay.yaml" down
```

Expect every migration to finish successfully on an empty database. The static disposable password is confined to this throwaway network and database. This migration image's command runs `pnpm db:migrate`, which resolves to `prisma migrate deploy`. Success: collect distinct evidence for migration replay and production-container readiness, and explain why the gate script alone covers neither all acceptance tests nor release authorization.

## Exercise 5.3 — Make a gate fail

Create an illustrative workflow outside `.github/`; GitHub will not discover it here. The first run must fail deliberately. Local execution below verifies the shell command's exit status, not GitHub scheduling or expression semantics.

```bash
cat > "$LAB_ROOT/learning-workflow.yaml" <<'YAML'
name: Learning failure gate
on:
  workflow_dispatch:
permissions:
  contents: read
jobs:
  gate:
    runs-on: ubuntu-24.04
    timeout-minutes: 5
    steps:
      - name: Inject a recognizable failure
        run: |
          printf 'intentional learning failure\n' >&2
          exit 23
      - name: Report failure path
        if: failure()
        run: printf 'The gate failed; collect diagnostics here.\n'
YAML
bash -c 'printf "intentional learning failure\n" >&2; exit 23'
printf 'observed exit=%s\n' "$?"
```

Predict whether a later normal step would run and whether the failure-report step would run. Change the example's failing command to a successful assertion and explain the new result. Optional hosted extension: put this example in `.github/workflows/` of a separate scratch repository you own, trigger it manually, and inspect both runs. Do not copy it into Calendo during this exercise. Hosted execution and branch-rule configuration require that separate repository; neither is validated by a local shell.

Success: preserve a deliberate nonzero status through diagnostics, and explain why `|| true` on the actual gate would hide failure. Draw a future task 6.3 job graph including migration replay, builds, production smoke checks, and existing contract/integration/browser gates. Leave implementation to its own task.

## Cleanup

The gate script stops the lab stack; resume with `lcompose up -d --wait --wait-timeout 180 --no-build` for guide 06. The replay project's `down` discards its temporary PostgreSQL data. Keep evidence and workflow examples under the lab directory.

## Explain before continuing

1. How do a cache, artifact, and container image serve different purposes?
2. Which operation's exit code should the gate return if collecting logs also fails?
3. What is missing between a green workflow and an enforced release policy?
4. Why must integration tests use a database separate from development?

Hints and explanations: [5.1–5.3](solutions.md#ci-51-53).

## References

- [GitHub Actions concepts](https://docs.github.com/en/actions/get-started/understand-github-actions).
- [Workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax).
- [Workflow artifacts](https://docs.github.com/en/actions/how-tos/writing-workflows/choosing-what-your-workflow-does/storing-and-sharing-data-from-a-workflow).
