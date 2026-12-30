import { defineConfig, devices } from '@playwright/test'

/**
 * The tests run against a production build of this checkout.
 * The dev server double-invokes effects, which would play a word twice.
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // The machines of GitHub have 4 cores. More workers than this make the tests slower by as much, and some run out of time.
  workers: process.env.CI ? 3 : undefined,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    // The trace is of the second time, which may pass.
    screenshot: 'only-on-failure',
    colorScheme: 'light',
    locale: 'zh-CN',
    // Nobody listens there. setup.ts answers the requests to other sites, but a page that closes can still send its statistics past it,
    // and the tests must not count as visitors of the real site.
    proxy: { server: 'http://127.0.0.1:9', bypass: '127.0.0.1' },
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, workers: process.env.CI ? 2 : undefined },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: 'yarn build && yarn vite preview --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
