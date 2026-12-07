import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: ['auth-browser/**/*.spec.ts', 'catalog-browser/**/*.spec.ts', 'audit-browser/**/*.spec.ts', 'chat-browser/**/*.spec.ts'],
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 12_000 },
  use: {
    ...devices['Desktop Chrome'],
    trace: process.env.CI && process.env.CHAT_EXPECT_MODE !== 'appsync' ? 'retain-on-failure' : 'off',
    screenshot: 'only-on-failure',
    channel: process.env.PLAYWRIGHT_CHROME_CHANNEL,
    baseURL: process.env.AUTH_TEST_BASE_URL ?? 'http://localhost:3000',
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    },
  },
});
