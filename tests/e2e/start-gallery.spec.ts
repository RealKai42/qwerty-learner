import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('开始页原版词库入口', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('原版词库卡片进入 /gallery', async ({ page }) => {
    await page.goto('/center', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('start-card-gallery').click()
    await expect(page).toHaveURL(/\/gallery$/)
  })
})
