import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('阅读模式转长文本', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('一键用文章开始长文本练习', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '阅读模式', exact: true }).click()

    await page.getByRole('button', { name: '导入文章' }).click()
    await page.locator('input[placeholder="标题（可留空，默认取正文首行）"]').fill('阅读转练习')
    await page.locator('textarea').fill('Alpha beta. Gamma delta.')
    await page.getByRole('button', { name: '导入', exact: true }).click()

    await expect(page.getByRole('heading', { name: '阅读转练习' })).toBeVisible()
    await page.getByRole('button', { name: '开始长文本练习' }).click()

    await expect(page.getByText('第 1 / 2 句')).toBeVisible()
    await expect(page.getByText('Alpha beta.')).toBeVisible()
  })
})
