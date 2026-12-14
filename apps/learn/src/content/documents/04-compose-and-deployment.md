# 04 — Compose and deployment

## Objectives and prerequisites

Complete guides 01–03. Load the common shell from the README. You will build Calendo, run it with separate data, verify HTTPS without changing system trust, and prove data survives recreation. Allow time for the first dependency installation and image build.

## Concepts

Compose describes a desired set of services, networks, and volumes. A project name scopes generated resource names. `depends_on` with `service_healthy` waits for a health check, while `service_completed_successfully` requires a one-shot job to exit successfully. These startup conditions do not continuously supervise dependencies after startup. An unhealthy status alone also does not make Docker restart a running container.

Deployment includes configuration, database schema, persistent data, application binaries, and the path clients use to reach them. Calendo applies migrations before starting the API. Its liveness endpoint confirms HTTP handling; readiness also checks a database query. Neither proves a user can sign in or reserve a room.

TLS encrypts traffic and authenticates the server using a certificate. A client must trust its issuer and request a matching hostname. Caddy can issue local certificates with its internal CA; public certificates require externally verifiable control of a hostname. Read [Caddy's HTTPS documentation](https://caddyserver.com/docs/automatic-https). This lab trusts the CA only through explicit client configuration.

## Exercise 4.1 — Build an isolated installation

Working directory: the Calendo repository root. Check that ports 18084 and 18443 are unused with `ss -ltn`. Create lab-only credentials and this complete override. Generate the environment once and retain it while its database volume exists: changing `POSTGRES_PASSWORD` does not change an already initialized database user's password.

```bash
cd "$CALENDO_REPO"
umask 077
LAB_DB_PASSWORD="$(openssl rand -hex 16)"
LAB_SESSION_SECRET="$(openssl rand -hex 32)"
cat > "$LAB_ROOT/production.env" <<EOF
CALENDO_DOMAIN=localhost
TLS_ISSUER=internal
POSTGRES_USER=calendo_learning
POSTGRES_PASSWORD=$LAB_DB_PASSWORD
POSTGRES_DB=calendo_learning
DATABASE_URL=postgresql://calendo_learning:$LAB_DB_PASSWORD@postgres:5432/calendo_learning
SESSION_SECRET=$LAB_SESSION_SECRET
HTTP_PORT=18084
HTTPS_PORT=18443
EOF
unset LAB_DB_PASSWORD LAB_SESSION_SECRET
cat > "$LAB_ROOT/compose.learning.yaml" <<'YAML'
services:
  api:
    image: ${LAB_API_IMAGE:-calendo-learning-api:v1}
  web:
    image: ${LAB_WEB_IMAGE:-calendo-learning-web:v1}
  migrate:
    image: ${LAB_MIGRATE_IMAGE:-calendo-learning-migrate:v1}
  caddy:
    ports: !override
      - '127.0.0.1:18084:80'
      - '127.0.0.1:18443:443'
YAML
lcompose config --quiet
lcompose build api web migrate
lcompose up -d --wait --wait-timeout 180 --no-build
lcompose ps -a
lcompose logs --tail 30 migrate
```

`!override` replaces the base port list rather than appending an extra publication. Compose interpolation takes the lab's exported image variables when provided; otherwise the three `v1` image tags are used. Do not dump fully rendered configuration into your notes: it includes credentials. The explicit project name overrides the base file's `name`.

Expect migration exit code 0 and healthy long-running services. If building fails, inspect the first failing build step. Local uncommitted workspace additions can affect a build because the Dockerfile runs the workspace build. Do not silently omit an application to make a check pass; record the failure and resolve the workspace separately. Success: start the stack without accessing or recreating your development database.

## Exercise 4.2 — Verify HTTPS and authentication

```bash
lcompose cp caddy:/data/caddy/pki/authorities/local/root.crt "$LAB_ROOT/root.crt"
openssl x509 -in "$LAB_ROOT/root.crt" -noout -subject -dates
labcurl https://localhost:18443/api/v1/health
labcurl https://localhost:18443/api/v1/health/ready
labcurl -o /dev/null -w 'login page: %{http_code}\n' https://localhost:18443/login
lcompose exec api node dist/modules/admin/bootstrap-admin.js
```

Use the interactive bootstrap prompt to create `lab.admin@example.test` with a new password of 15–128 characters. Do not reuse a real account's password. The bootstrap requires a terminal, so do not add `-T` to that command. Now create a private login payload; the Python password prompt reads from the terminal and does not echo the password.

```bash
python3 - <<'PY'
import getpass
import json
import os
from pathlib import Path

root = Path(os.environ["LAB_ROOT"])
payload = {"email": "lab.admin@example.test", "password": getpass.getpass("Lab admin password: ")}
(root / "login.json").write_text(json.dumps(payload))
PY
labcurl -c "$LAB_ROOT/cookies.txt" https://localhost:18443/api/v1/auth/csrf \
  -o "$LAB_ROOT/csrf.json"
LAB_CSRF="$(python3 -c 'import json,os; print(json.load(open(os.environ["LAB_ROOT"]+"/csrf.json"))["csrfToken"])')"
labcurl -b "$LAB_ROOT/cookies.txt" -c "$LAB_ROOT/cookies.txt" \
  -H 'Content-Type: application/json' -H "X-CSRF-Token: $LAB_CSRF" \
  --data-binary @"$LAB_ROOT/login.json" https://localhost:18443/api/v1/auth/login \
  -o "$LAB_ROOT/auth.json"
unset LAB_CSRF
labcurl -b "$LAB_ROOT/cookies.txt" https://localhost:18443/api/v1/auth/me
```

Expect HTTP 200 and the synthetic administrator identity. Login rotates the session and CSRF token: later mutations must use `auth.json`'s token, not the anonymous token. Keep cookies, passwords, and tokens out of workbook output. Use the explicit `https://localhost:18443` URL: the ordinary HTTP-to-HTTPS redirect is not configured to know this host's alternate port.

To prepare data for recovery exercises, create a room and a future booking through the API:

```bash
LAB_CSRF="$(python3 -c 'import json,os; print(json.load(open(os.environ["LAB_ROOT"]+"/auth.json"))["csrfToken"])')"
labcurl -b "$LAB_ROOT/cookies.txt" -H "X-CSRF-Token: $LAB_CSRF" \
  -H 'Content-Type: application/json' \
  --data '{"name":"Learning room","location":"Lab floor","capacity":4}' \
  https://localhost:18443/api/v1/rooms -o "$LAB_ROOT/room.json"
python3 - <<'PY'
from datetime import datetime, timedelta, timezone
from pathlib import Path
import json
import os

root = Path(os.environ["LAB_ROOT"])
start = datetime.now(timezone.utc) + timedelta(days=7)
payload = {
    "roomId": json.loads((root / "room.json").read_text())["id"],
    "title": "Recovery rehearsal",
    "startsAt": start.isoformat(),
    "endsAt": (start + timedelta(minutes=30)).isoformat(),
}
(root / "booking-request.json").write_text(json.dumps(payload))
PY
labcurl -b "$LAB_ROOT/cookies.txt" -H "X-CSRF-Token: $LAB_CSRF" \
  -H 'Content-Type: application/json' --data-binary @"$LAB_ROOT/booking-request.json" \
  https://localhost:18443/api/v1/bookings -o "$LAB_ROOT/booking.json"
unset LAB_CSRF
python3 -c 'import json,os; print(json.load(open(os.environ["LAB_ROOT"]+"/booking.json"))["id"])'
```

Expect a room and booking ID. Repeating this section creates additional rooms; do not assume it is idempotent. For a browser extension, import the lab CA into a temporary browser profile only, open the HTTPS URL, sign in, and confirm the room and booking display in Asia/Ho_Chi_Minh time. Browser CA import differs by browser and is optional; curl performs the required verified TLS checks.

Success: verify the page, readiness, and an authenticated data mutation as separate checks. Explain why `TRUST_PROXY=true` is appropriate only while Caddy remains the sole external route to the API.

## Exercise 4.3 — Recreate services and retain data

```bash
lcompose down
lcompose up -d --wait --wait-timeout 180 --no-build
labcurl https://localhost:18443/api/v1/health/ready
labcurl -b "$LAB_ROOT/cookies.txt" https://localhost:18443/api/v1/auth/me
labcurl -b "$LAB_ROOT/cookies.txt" https://localhost:18443/api/v1/bookings
```

Expect the same admin and booking after full container recreation. `down` retains named volumes unless asked to delete them. A long break may expire the session; rerun only the login portion of 4.2, then verify the booking still exists. The CA also persists in its Caddy volume. Success: distinguish container recreation, session expiry, and data deletion.

## Cleanup and next guide

Keep this stack and environment for guides 05–08. To pause it, use `lcompose stop`; resume with `lcompose up -d --wait --wait-timeout 180 --no-build`. Final cleanup is in the capstone. Do not run `down --volumes` while you still need the synthetic data.

## Explain before continuing

1. What does migration success prove, and what does it leave untested?
2. Why can liveness pass while readiness fails?
3. Why does trusting a CA differ from disabling certificate verification?
4. What remains after `down`, and what changes with `down --volumes`?

Hints and explanations: [4.1–4.3](solutions.md#deployment-41-43).

## References

- [Compose startup order](https://docs.docker.com/compose/how-tos/startup-order/).
- [Compose merge rules](https://docs.docker.com/reference/compose-file/merge/), including `!override`.
- [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https).
