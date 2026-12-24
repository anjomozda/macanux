import { defineConfig, devices } from '@playwright/test';

const PORT = 4273;
const CI = !!process.env['CI'];
/** `BROWSERS=all npm run e2e` also uses the engines of Firefox and Safari. */
const everywhere = process.env['BROWSERS'] === 'all';

/** The tests run against a real build, so that they also cover the offline copy and the CSP. */
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  workers: CI ? 2 : 6,
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/`,
    // Recording slows everything down, so it only starts when a test needs a second try.
    trace: 'on-first-retry',
  },
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}/`,
    // A server that is still running could show an older build, and nobody would notice.
    reuseExistingServer: false,
  },
  projects: [
    {
      name: 'desktop',
      testIgnore: /phone\.spec/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } },
    },
    {
      name: 'phone',
      testMatch: /(phone|access)\.spec/,
      use: { ...devices['Pixel 7'] },
    },
    ...(everywhere
      ? [
          {
            name: 'firefox',
            testIgnore: /phone\.spec/,
            use: { ...devices['Desktop Firefox'], viewport: { width: 1366, height: 768 } },
          },
          {
            name: 'safari',
            testIgnore: /phone\.spec/,
            use: { ...devices['Desktop Safari'], viewport: { width: 1366, height: 768 } },
          },
          { name: 'iphone', testMatch: /phone\.spec/, use: { ...devices['iPhone 14'] } },
        ]
      : []),
  ],
});
