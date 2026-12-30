import { defineConfig, devices } from '@playwright/test';
import config from './playwright.config.ts';

/** `pnpm screenshots`: pictures of the portal, with demo data, for the website's Customer Portal page. */
export default defineConfig({
  ...config,
  testDir: 'screenshots',
  retries: 0,
  use: {
    ...config.use,
    ...devices['Desktop Chrome'],
    viewport: { width: 1200, height: 800 },
    deviceScaleFactor: 2,
  },
});
