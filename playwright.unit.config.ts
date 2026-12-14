import { defineConfig } from '@playwright/test'

/**
 * 纯逻辑单元测试（不启动浏览器、不依赖 dev server）。
 *
 *   yarn test:unit
 */
export default defineConfig({
  testDir: './tests/unit',
  fullyParallel: true,
  reporter: [['list']],
  timeout: 20 * 1000,
})
