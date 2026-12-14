# 07 — Backup and recovery

## Objectives and prerequisites

Complete guide 04 and keep its synthetic admin, room, booking, credentials, and volumes. If you completed guide 06, clear its image overrides as described there. Load the common shell and start the lab with `lcompose up -d --wait --wait-timeout 180 --no-build`. Learn to prove that a backup is restorable rather than assuming a file is sufficient.

## Concepts

`pg_dump` makes a consistent logical snapshot of one database. A custom-format archive is restored with `pg_restore`. Use tooling compatible with the server: this lab runs the PostgreSQL 18 tools inside the PostgreSQL 18 service. Dumping a database does not capture every cluster-wide role, host setting, certificate, environment secret, or application image required to rebuild a deployment. See [PostgreSQL 18 backup documentation](https://www.postgresql.org/docs/18/backup-dump.html).

Recovery point objective (RPO) is the acceptable amount of lost data, measured in time. Recovery time objective (RTO) is the acceptable time to restore service. The latest usable backup bounds recoverable data; detection, provisioning, restoration, and verification all contribute to recovery time. A backup stored only on the same machine is vulnerable to losing that machine.

A live filesystem copy of PostgreSQL's data directory is not equivalent to a supported backup procedure. A database volume also does not protect against a valid but mistaken DELETE. Test restoration into a separate database first. This guide never drops or overwrites the source database.

## Exercise 7.1 — Make a backup with evidence

Working directory: repository root. Confirm the lab database name and synthetic row counts. The SQL prints no password hashes or session tokens.

```bash
mkdir -p "$LAB_ROOT/backups"
chmod 700 "$LAB_ROOT/backups"
lcompose exec -T postgres psql -U calendo_learning -d calendo_learning \
  -c 'SELECT current_database(); SELECT count(*) AS users FROM users; SELECT count(*) AS rooms FROM rooms; SELECT count(*) AS bookings FROM bookings;'
date -u +%FT%TZ > "$LAB_ROOT/backups/backup-started.txt"
lcompose exec -T postgres pg_dump -U calendo_learning -d calendo_learning \
  --format=custom --no-owner --no-acl > "$LAB_ROOT/backups/calendo.dump"
printf 'dump exit=%s\n' "$?"
test -s "$LAB_ROOT/backups/calendo.dump"
sha256sum "$LAB_ROOT/backups/calendo.dump" > "$LAB_ROOT/backups/calendo.dump.sha256"
lcompose exec -T postgres pg_restore --list < "$LAB_ROOT/backups/calendo.dump" \
  > "$LAB_ROOT/backups/archive-list.txt"
```

Expect a successful exit, a nonempty archive, and a table-of-contents listing containing application tables and migration history. Inspect the dump exit status before trusting the file; shell redirection can create an empty file even when a command fails. A checksum detects changes to this file, not logical correctness or restore compatibility. Success: record backup time, source identity, counts, format, and checksum without exposing secrets.

## Exercise 7.2 — Restore into another database

Use a new database named `learning_restore` inside the lab PostgreSQL instance. If it already exists from a prior attempt, choose a new disposable name consistently instead of dropping it blindly.

```bash
sha256sum -c "$LAB_ROOT/backups/calendo.dump.sha256"
date +%s > "$LAB_ROOT/backups/restore-started.txt"
lcompose exec -T postgres createdb -U calendo_learning learning_restore
lcompose exec -T postgres pg_restore -U calendo_learning -d learning_restore \
  --no-owner --no-acl --exit-on-error < "$LAB_ROOT/backups/calendo.dump"
lcompose exec -T postgres psql -U calendo_learning -d learning_restore \
  -c 'SELECT current_database(); SELECT count(*) AS users FROM users; SELECT count(*) AS rooms FROM rooms; SELECT count(*) AS bookings FROM bookings; SELECT title, starts_at, ends_at FROM bookings ORDER BY starts_at;'
```

Compare identities and counts with the source. Verify the database overlap constraint survived the restore:

```bash
lcompose exec -T postgres psql -U calendo_learning -d learning_restore \
  -c "SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid = 'bookings'::regclass AND contype = 'x';"
```

Expect the exclusion constraint that rejects overlapping room reservations. Counts alone would not prove its presence. Now start an additional API container temporarily pointed at the restored database. The command below constructs its URL from the container's environment, so no host credentials are printed:

```bash
lcompose run -d --no-deps --name calendo-learning-restore-api api \
  node --input-type=module -e \
  'const url = new URL(process.env.DATABASE_URL); url.pathname = "/learning_restore"; process.env.DATABASE_URL = url.toString(); await import("./dist/main.js");'
timeout 60 bash -c '
  until docker exec calendo-learning-restore-api node -e '\''fetch("http://127.0.0.1:3001/api/v1/health/ready").then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))'\''; do
    sleep 1
  done
'
docker logs --tail 20 calendo-learning-restore-api
```

Expect readiness to succeed against the restored database. This proves the restored schema is usable by the current API, but not a complete browser journey. To rehearse a full recovery in the capstone, point the whole isolated stack at the restored database and repeat authenticated checks. Success: verify restored records, database rules, and application readiness separately.

## Exercise 7.3 — Measure data loss and recovery

Add a synthetic room to the source database after the backup. This is deliberately controlled SQL for recovery evidence, not an example of normal application access; normal changes go through the API.

```bash
lcompose exec -T postgres psql -U calendo_learning -d calendo_learning -v ON_ERROR_STOP=1 \
  -c "INSERT INTO rooms (id, name, location, capacity, amenities, status, created_at, updated_at) VALUES (gen_random_uuid(), 'After-backup marker', 'Lab floor', 2, ARRAY[]::text[], 'ACTIVE', now(), now());"
lcompose exec -T postgres psql -U calendo_learning -d calendo_learning \
  -c "SELECT count(*) FROM rooms WHERE name = 'After-backup marker';"
lcompose exec -T postgres psql -U calendo_learning -d learning_restore \
  -c "SELECT count(*) FROM rooms WHERE name = 'After-backup marker';"
python3 - <<'PY'
from pathlib import Path
import os
import time

root = Path(os.environ["LAB_ROOT"]) / "backups"
start = int((root / "restore-started.txt").read_text())
print(f"Elapsed recovery rehearsal time: {int(time.time()) - start} seconds")
PY
```

Expect the marker only in the source. Explain why the backup is correct despite lacking this later write. Define practice objectives of RPO ≤24 hours and RTO ≤30 minutes; compare your evidence with them. Your measured time includes manual verification after the restore began, but excludes acquiring a replacement host and detecting a real incident. Do not present it as a guaranteed production RTO.

Independently write a pre-upgrade checklist covering a verified backup, current release identity, schema compatibility, stop conditions, and recovery verification. This prepares task 6.4 without completing its production runbook. Success: describe what data would be lost and why restoring a backup is a deliberate recovery decision.

## Cleanup

```bash
docker stop calendo-learning-restore-api
docker rm calendo-learning-restore-api
```

Keep `learning_restore` and the dump for the capstone. They live only inside the isolated lab database volume. Keep a separate encrypted backup destination in a real deployment; `/tmp` is intentionally temporary here.

## Explain before continuing

1. Why can a backup command fail and still leave a file on disk?
2. Which parts of the deployment are absent from a single-database dump?
3. How do you know the restored database rejects overlapping bookings?
4. Why might restoring yesterday's backup be worse than rolling back only an image?

Hints and explanations: [7.1–7.3](solutions.md#recovery-71-73).

## References

- [PostgreSQL 18 SQL dumps](https://www.postgresql.org/docs/18/backup-dump.html).
- [pg_dump](https://www.postgresql.org/docs/18/app-pgdump.html).
- [pg_restore](https://www.postgresql.org/docs/18/app-pgrestore.html).
