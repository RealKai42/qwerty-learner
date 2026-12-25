import base from './playwright.config'
import { defineConfig, devices } from '@playwright/test'

/** The build for GitHub Pages. It is below /qwerty-learner, so a path that works on the main site can be missing there. */
export default defineConfig({
  ...base,
  testDir: './tests/mirror',
  use: { ...base.use, baseURL: 'http://127.0.0.1:4174' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'cross-env REACT_APP_DEPLOY_ENV=pages vite build --base=./ --outDir build-mirror && node scripts/serve-mirror.js',
    url: 'http://127.0.0.1:4174/qwerty-learner/',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
