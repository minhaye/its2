import {defineConfig, devices} from '@playwright/test';

// Task 17 ③: PLAYWRIGHT_BASE_URL runs the suite against an already deployed URL instead of a
// local preview server. Only use it for a deployment in demo mode (no Supabase variables): the
// tests log in with the sample accounts and register new accounts.
const externalBaseURL = process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: true,
  use: {
    baseURL: externalBaseURL || 'http://127.0.0.1:4173',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    trace: 'retain-on-failure',
  },
  projects: [
    {name: 'desktop', use: {...devices['Desktop Chrome']}},
    {name: 'mobile', use: {...devices['Pixel 7'], defaultBrowserType: 'chromium'}},
  ],
  webServer: externalBaseURL
    ? undefined
    : {
        command: 'npm run preview -- --port 4173 --strictPort',
        url: 'http://127.0.0.1:4173',
        reuseExistingServer: !process.env.CI,
      },
});
