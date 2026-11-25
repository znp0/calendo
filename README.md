# Calendo

Calendo is an internal meeting room booking and scheduling app. Employees can find rooms, view availability, and manage their reservations. Administrators manage users, rooms, and organization-wide bookings.

Built with Next.js, NestJS, PostgreSQL, and Prisma in a pnpm and Turborepo workspace.

## Database setup

Copy the root and API `.env.example` files to `.env` in their respective directories, then set matching PostgreSQL credentials in both files. Generate the API's `SESSION_SECRET` with `openssl rand -hex 32`.

```sh
pnpm install
pnpm db:up
pnpm --filter @calendo/api db:migrate
pnpm dev
```

Installation generates Prisma Client. After schema changes, regenerate it with `pnpm --filter @calendo/api db:generate`.

The API liveness endpoint is `/api/v1/health`. Database connectivity is checked at `/api/v1/health/ready`.

In production, session cookies require HTTPS. Set `TRUST_PROXY=true` when a single trusted reverse proxy terminates HTTPS and is the only way to reach the API.
