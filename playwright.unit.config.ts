import { defineConfig } from '@playwright/test'

/** Calculations without a browser. They take seconds, so they can go through many more cases than the tests of the pages. */
export default defineConfig({
  testDir: './tests/unit',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
})
