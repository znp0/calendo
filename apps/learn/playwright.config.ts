import { defineConfig, devices } from '@playwright/test';

const externalUrl = process.env.LEARN_E2E_URL;

export default defineConfig({
  testDir: './e2e',
  workers: 2,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: externalUrl ?? 'http://127.0.0.1:3103',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 1000 },
      },
    },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: externalUrl
    ? undefined
    : {
        command: 'pnpm exec next start --hostname 127.0.0.1 --port 3103',
        url: 'http://127.0.0.1:3103',
        reuseExistingServer: false,
        timeout: 60_000,
      },
});
