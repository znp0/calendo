# Calendo

Calendo is an internal meeting room booking and scheduling app. Employees can find rooms, view availability, and manage their reservations. Administrators manage users, rooms, and organization-wide bookings.

## Local setup

Copy `.env.example` and `apps/api/.env.example` to `.env` in their respective directories. Set matching PostgreSQL credentials, a Keycloak administrator password, and generate `SESSION_SECRET` with `openssl rand -hex 32`.

```sh
pnpm install
docker compose up -d
pnpm --filter @calendo/api db:migrate
pnpm dev
```

After schema changes, run `pnpm --filter @calendo/api db:generate`.

After API contract changes, run `pnpm api:types`.

The API exposes `/api/v1/health` and `/api/v1/health/ready`. Production sessions require HTTPS. Set `TRUST_PROXY=true` only when a single trusted HTTPS proxy is the sole route to the API.

## Create the first admin

After migrations, run these commands in a terminal. Enter the admin's name, email, and a password of 15 to 128 characters. Password typing is hidden.

```sh
pnpm --filter @calendo/api build
pnpm --filter @calendo/api bootstrap:admin
```

Rerunning the command leaves existing accounts intact.

## SSO

Keycloak starts with the local stack. See the [Keycloak setup and demo guide](deploy/keycloak/README.md) to configure SSO alongside password login. Run `pnpm test:sso` for disposable Keycloak desktop/mobile acceptance tests; Docker is required.

## Production containers

Copy `.env.production.example` to `.env.production` and replace the placeholders. Point the hostname at the server; allow ports 80 and 443. For private hostnames, set `TLS_ISSUER=internal` and trust Caddy's root CA on client devices.

```sh
docker compose --env-file .env.production -f compose.production.yaml up -d --build --wait
docker compose --env-file .env.production -f compose.production.yaml exec api node dist/modules/admin/bootstrap-admin.js
```

Only Caddy publishes ports. Startup waits for database health, successful migrations, and application health. PostgreSQL data and Caddy certificates use named volumes; retain them when recreating containers.

Run `pnpm test:compose` to build and verify a fresh disposable production stack, including HTTPS login, booking conflicts, and persistence after container recreation. Docker is required; the check uses random local ports and removes its own containers and volumes. Failure diagnostics appear in `.artifacts/compose-smoke/`. CI's `release-readiness` check requires application tests, browser suites, API type verification, and this container check to pass.
