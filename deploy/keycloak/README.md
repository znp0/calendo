# Local Keycloak SSO

Calendo admins manage app users, roles, rooms, and bookings. Keycloak admins manage the separate central login service. One person can manage both; permissions are independent. A Keycloak account alone grants no Calendo access.

## Set up the provider

1. Add `KEYCLOAK_ADMIN_USERNAME=admin`, a strong `KEYCLOAK_ADMIN_PASSWORD`, and `KEYCLOAK_PORT=8080` to the root `.env` file. Start `docker compose up -d` to run PostgreSQL and Keycloak, then open `http://127.0.0.1:8080`. Keycloak persists its configuration in `keycloak-data` and binds only to loopback. Keep using `127.0.0.1` for both services throughout the demo.
2. Sign in to the administration console with those credentials. Create a realm named `calendo`; reserve `master` for service administration. In Realm settings → Login, leave user registration disabled.
3. In the `calendo` realm, create an OpenID Connect client with client ID `calendo`. Turn Client authentication on, enable Standard flow, and disable Direct access grants and Implicit flow. Set Valid redirect URIs to exactly `http://127.0.0.1:3000/api/v1/auth/sso/callback`. Do not use a wildcard. In Advanced settings, require PKCE method `S256`. No browser-origin wildcard or API audience configuration is needed: the NestJS backend exchanges the code.
4. Copy the client secret from the client's Credentials tab into `SSO_CLIENT_SECRET` in `apps/api/.env`. Also set `SSO_ENABLED=true`, `SSO_ISSUER=http://127.0.0.1:8080/realms/calendo`, `SSO_CLIENT_ID=calendo`, and `SSO_CALLBACK_URL=http://127.0.0.1:3000/api/v1/auth/sso/callback`. Restart the API after configuration changes. Never commit real secrets or realm exports containing credentials.
5. Run `pnpm --filter @calendo/api db:migrate`, then start Calendo normally. Create a user in the Keycloak `calendo` realm, fill in their profile, and set a non-temporary password under Credentials. Separately create their Calendo account through the existing bootstrap/admin workflow. The passwords are separate; no automatic synchronization or email matching occurs.

## Connect and demonstrate SSO

1. Open `http://127.0.0.1:3000`, sign in with the Calendo password, and open Account → Single sign-on → Connect SSO. Sign in to the intended Keycloak account. Calendo should confirm the connection. Each Calendo user can connect one identity, and each identity can belong to only one Calendo user.
2. Sign out of Calendo. Select Sign in with SSO; the existing Keycloak session should return you to Calendo without another password prompt.
3. Open `http://127.0.0.1:8080/realms/calendo/account/` in another tab and select Sign in if prompted. The Account Console is a second application using the same Keycloak session. You should not need to enter credentials again.
4. In a private browser window, try an unconnected Keycloak user. Calendo must refuse access and explain how to connect an existing account. Deactivating the Calendo account also blocks access through SSO.

Calendo logout ends only the Calendo session. Use the Keycloak Account Console to end the central session when needed, especially on shared devices. Password login remains available, including while Keycloak is offline. Account roles/status are owned by Calendo; changing a Keycloak profile does not change app permissions. Connection removal/replacement, automatic account creation, and provider-wide logout are outside this release.

## Verification and deployment

Run `pnpm test:sso` after dependency installation and application builds. It provisions a fresh Docker Keycloak instance on a random loopback port, creates disposable users and client credentials, runs desktop/mobile browser tests against an isolated PostgreSQL schema, and removes its own container. The separate test PostgreSQL service must already be available, as with `pnpm test:e2e`.

The local Keycloak service uses development mode. For deployment, use a separately operated Keycloak service with HTTPS and durable production database storage; follow the [Keycloak production guidance](https://www.keycloak.org/server/configuration). Set the SSO variables in `.env.production`, register the exact HTTPS Calendo callback, and retain the API's outbound identity-provider connectivity. No additional inbound API or database ports are published. Local HTTP issuers/callbacks are rejected in production. Disable SSO with `SSO_ENABLED=false` to hide its controls and retain password access; the additive migration preserves existing users and bookings.

If sign-in fails, check the issuer's discovery URL, client secret, exact callback address, and whether the identity is connected to an active Calendo account. An expired/reused attempt must be restarted. Browser and API must both reach the same issuer address. Changing ports requires updating the Keycloak client and API configuration. Never paste callback query strings, session cookies, or client secrets into logs or support messages.
