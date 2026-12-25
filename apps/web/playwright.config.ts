import { defineConfig, devices } from '@playwright/test';

const databaseUrl = process.env.E2E_DATABASE_URL;
if (!databaseUrl) {
  throw new Error('Run pnpm test:e2e to prepare the isolated test database.');
}

const webPort = process.env.E2E_WEB_PORT ?? '3000';
const apiPort = process.env.E2E_API_PORT ?? '3001';
const webOrigin = `http://127.0.0.1:${webPort}`;
const apiOrigin = `http://127.0.0.1:${apiPort}`;

export default defineConfig({
  testDir: './e2e',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: webOrigin,
    trace: 'retain-on-failure',
    timezoneId: 'America/New_York',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'pnpm --filter @calendo/api start',
      cwd: '../..',
      url: `${apiOrigin}/api/v1/health`,
      reuseExistingServer: false,
      env: {
        NODE_ENV: 'test',
        HOST: '127.0.0.1',
        PORT: apiPort,
        DATABASE_URL: databaseUrl,
        SESSION_SECRET: 'disposable-playwright-session-secret',
        TRUST_PROXY: 'false',
        SWAGGER_ENABLED: 'true',
        SSO_ENABLED: process.env.E2E_SSO ?? 'false',
        SSO_ISSUER: process.env.E2E_SSO_ISSUER ?? '',
        SSO_CLIENT_ID: 'calendo',
        SSO_CLIENT_SECRET: process.env.E2E_SSO_CLIENT_SECRET ?? '',
        SSO_CALLBACK_URL: `${webOrigin}/api/v1/auth/sso/callback`,
      },
    },
    {
      command: 'pnpm start',
      url: webOrigin,
      reuseExistingServer: false,
      env: {
        NODE_ENV: 'production',
        HOSTNAME: '127.0.0.1',
        PORT: webPort,
        API_PROXY_ORIGIN: apiOrigin,
      },
    },
  ],
});
