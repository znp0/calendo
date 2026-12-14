# Capstone — Release, diagnose, and recover Calendo

## Goal and prerequisites

Use the eight guides to operate an isolated Calendo installation. First attempt each objective using only its acceptance criteria; return to the guides for commands when needed. Record where you needed help. Work only with the `calendo-learning` project and synthetic data.

Complete guides 01–08 and retain the lab environment, image tags, synthetic booking, and backup. No VM, public domain, or paid account is required. A clean-host VM rehearsal is an optional extension, not a prerequisite.

## Part 1 — Explain and deploy

Draw the request path, service networks, listening versus published ports, storage lifetimes, and startup dependencies from memory. Name the source revision and describe any uncommitted changes included in the build. Start the isolated HTTPS stack using the existing local images. Verify certificate trust, the login page, readiness, authentication, and the synthetic booking. Explain the limits of each check.

Acceptance: provide the diagram, source record, selected image identities, migration evidence, a successful authenticated request, and the retained booking ID. Do not record passwords or tokens.

## Part 2 — Deliver an artifact and evaluate rollback

Repeat the local registry exercise, record digests for API, web, and migrate, and deploy those exact artifacts with serialized updates. Repeat the toy v2 → v1 rollback demonstration. State whether a hypothetical Calendo release removing a required column could safely use the same rollback procedure.

Acceptance: show image references before and after promotion, a successful smoke check, evidence of the toy response change, and a schema compatibility decision. Report the observed deployment interruption instead of claiming zero downtime. Shut down the registry and clear image overrides as described in guide 06 before continuing.

## Part 3 — Diagnose an outage

Choose one fault from guide 08: API stopped or PostgreSQL stopped. Predict the user impact, inject it, and diagnose it using at least two independent observations before recovery. Restore service, confirm readiness and the authenticated booking, and write a short incident report.

Acceptance: distinguish upstream unavailability from database unavailability, explain liveness versus readiness, and propose a specific improvement with a way to test it. Keep the normal synthetic source database intact.

## Part 4 — Recover the whole lab against restored data

Use guide 07 to create and verify a backup, restore it into `learning_restore`, and confirm application readiness against it. If that database already contains a previous rehearsal, use that verified restore or restore into another new disposable database with a consistent name. Stop the additional restore API before switching the main lab.

Create an alternative lab environment file that changes only the database URL's database component. This does not print credentials. The production Compose configuration passes `DATABASE_URL` to migration and API services; PostgreSQL initialization still uses the original database name.

```bash
source /tmp/calendo-learning/env.sh
python3 - <<'PY'
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit
import os

root = Path(os.environ["LAB_ROOT"])
lines = (root / "production.env").read_text().splitlines()
result = []
for line in lines:
    if line.startswith("DATABASE_URL="):
        url = urlsplit(line.split("=", 1)[1])
        line = "DATABASE_URL=" + urlunsplit(url._replace(path="/learning_restore"))
    result.append(line)
(root / "restored.env").write_text("\n".join(result) + "\n")
(root / "restored.env").chmod(0o600)
PY
lrestored() {
  docker compose --project-name calendo-learning \
    --env-file "$LAB_ROOT/restored.env" \
    --project-directory "$CALENDO_REPO" \
    -f "$CALENDO_REPO/compose.production.yaml" \
    -f "$LAB_ROOT/compose.learning.yaml" "$@"
}
lrestored up -d --wait --wait-timeout 180 --no-build --force-recreate
labcurl https://localhost:18443/api/v1/health/ready
labcurl -b "$LAB_ROOT/cookies.txt" https://localhost:18443/api/v1/auth/me
labcurl -b "$LAB_ROOT/cookies.txt" https://localhost:18443/api/v1/bookings
```

If a cookie was created after the backup, its session may not exist in the restore. Repeat only the login commands from guide 04, then retry the authenticated requests. This is expected recovery behavior, not a reason to bypass authentication. Confirm the original synthetic booking, original user, migration history, and overlap constraint. Explain why an after-backup marker is absent.

For stronger behavior verification, fetch the authenticated CSRF token as in guide 04 and resubmit the existing `booking-request.json`. If its start is still in the future and the original booking remains confirmed, expect HTTP 409 for overlap. Use curl without `--fail` for this expected error, preserving certificate verification:

```bash
LAB_CSRF="$(python3 -c 'import json,os; print(json.load(open(os.environ["LAB_ROOT"]+"/auth.json"))["csrfToken"])')"
curl --silent --show-error --max-time 10 --cacert "$LAB_ROOT/root.crt" \
  --resolve localhost:18443:127.0.0.1 -b "$LAB_ROOT/cookies.txt" \
  -H "X-CSRF-Token: $LAB_CSRF" -H 'Content-Type: application/json' \
  --data-binary @"$LAB_ROOT/booking-request.json" \
  -o "$LAB_ROOT/restored-conflict.json" -w 'HTTP %{http_code}\n' \
  https://localhost:18443/api/v1/bookings
unset LAB_CSRF
```

If more than seven days passed since guide 04, create a new future booking in the source before taking a new backup and restoring into a fresh disposable database. An expired booking request tests time validation, not overlap handling.

Acceptance: provide backup and restore evidence, RPO/RTO estimates with limitations, the restored user and booking, and the overlap rejection. Restore the main lab's original target afterward:

```bash
lcompose up -d --wait --wait-timeout 180 --no-build --force-recreate
labcurl https://localhost:18443/api/v1/health/ready
unset -f lrestored
```

## Part 5 — Hand over your runbook

Write a one-page runbook covering prerequisites, configuration locations without secrets, release selection, migration execution, deployment, verification, backup, restoration, rollback decisions, and common failures. Include the commands you actually used, not commands you assume will work. Explain what a fresh host would need that your machine already had.

Acceptance: you can follow your own runbook from a new Bash terminal without relying on undocumented shell state. Optional extension: ask someone to review it or use it on a disposable VM. No messages to other people are required by this workbook.

## Final cleanup

First copy redacted learning notes and any backup you want to retain out of `/tmp`. Deliberately discard only this project's synthetic databases and Caddy certificates when you are finished:

```bash
source /tmp/calendo-learning/env.sh
lcompose down --volumes --remove-orphans
docker ps -a --filter 'name=calendo-learning-' --format '{{.Names}}'
docker volume ls --filter 'name=calendo-learning' --format '{{.Name}}'
docker network ls --filter 'name=calendo-learning' --format '{{.Name}}'
```

The listing commands are inspection, not deletion. If a miniature lab remains, return to that guide's exact named cleanup commands. Do not delete unrelated resources or run global prune commands. Lab images may remain cached; inspect them and remove only the specific learning tags if you want the disk space back. Keep the Markdown guides; no documentation should be committed under this project's rules.

## Completion

Repeat the workbook's starting assessment. You have completed the capstone when your evidence demonstrates deployment, artifact identity, diagnosis, restoration, authenticated behavior, overlap enforcement, and scoped cleanup—and you can explain the mechanism behind each result.
