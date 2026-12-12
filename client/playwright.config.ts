import { defineConfig, devices } from '@playwright/test';

/**
 * Headless accessibility + keyboard gate (axe-core). Runs against a running stack:
 *   docker compose -f docker-compose.prod.yml up --build -d   # http://localhost:8080
 *   cd client && npm run test:a11y
 * BASE_URL overrides the target; CHROME_PATH uses an installed Chrome instead of
 * Playwright's bundled Chromium (e.g. where `npx playwright install` can't download).
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: false, // one shared stack and one rate-limit bucket: keep requests sequential
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env.BASE_URL ?? 'http://localhost:8080',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
});
