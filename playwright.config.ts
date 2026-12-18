import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env['BASE_URL'] || 'http://127.0.0.1:4200';
const isRemote = Boolean(process.env['BASE_URL']);
const serveDist = Boolean(process.env['E2E_SERVE_DIST']);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  retries: process.env['CI'] ? 2 : 0,
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env['CHROME_BIN']
          ? { launchOptions: { executablePath: process.env['CHROME_BIN'] } }
          : {}),
      },
    },
  ],
  ...(isRemote
    ? {}
    : {
        webServer: {
          command: serveDist ? 'node e2e/serve-dist.mjs' : 'npm start',
          url: baseURL,
          reuseExistingServer: !process.env['CI'],
          timeout: 120_000,
        },
      }),
});
