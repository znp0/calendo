# Calendo Learn

Run `pnpm dev:learn` from the repository root and open <http://localhost:3003>. This independent app needs no API, database, or secrets. It includes eight modules, 24 exercises, local notes and completion, search, knowledge checks, and interactive network, release, and recovery models.

Progress and notes stay in this browser. Export the notebook before clearing browser storage. Simulations do not run commands or inspect your computer; practical exercises run in your own terminal.

The twelve Markdown snapshots under `src/content/documents/` let clean checkouts build without ignored `docs/` files. After editing local sources, run `pnpm --filter @calendo/learn content:sync`; `content:check` detects drift when those local sources exist. Do not edit snapshots directly. The app uses its own [design system](design-system.md).

Checks: `pnpm --filter @calendo/learn lint`, `check-types`, `test`, `build`, and `test:e2e`. Browser tests use the production build on port 3103. With `pnpm dev:learn` running, use `LEARN_E2E_URL=http://localhost:3003 pnpm --filter @calendo/learn test:e2e` to check development-only warnings. Be Vietnam Pro and Noto Sans are self-hosted; their licenses are copied into `/fonts/licenses/` during dev and build.
