import { defineConfig, devices } from '@playwright/test'

/**
 * Runs against `e2e/app`, a page with one board per scenario.
 *
 * Uses the Chrome that is installed. `E2E_BROWSERS=chromium,firefox,webkit` runs the browsers of
 * Playwright instead, after `yarn playwright install`.
 */
const browsers = process.env.E2E_BROWSERS?.split(',')

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.e2e.ts',
  outputDir: './results',
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  timeout: 30_000,
  maxFailures: 12,
  use: {
    baseURL: 'http://localhost:4199',
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
  },
  projects: browsers
    ? browsers.map((name) => ({ name, use: { browserName: name as 'chromium' } }))
    : [{ name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } }],
  webServer: {
    command: 'yarn vite --config e2e/app/vite.config.ts',
    cwd: '..',
    url: 'http://localhost:4199',
    reuseExistingServer: !process.env.CI,
  },
})
