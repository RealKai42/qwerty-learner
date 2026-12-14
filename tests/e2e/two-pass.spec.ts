import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test('章节双练先抄写再默写', async ({ page }) => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')
  await page.addInitScript(() => {
    window.localStorage.setItem('twoPassChapter', 'true')
  })
  await page.goto('/markdown')
  await page.locator('textarea').fill('They **abandon** the plan.')
  await page.locator('input[placeholder="词单名称（可留空）"]').fill('章节双练测试')
  await page.getByRole('button', { name: '导入并保存' }).click()
  const item = page.locator('li').filter({ hasText: '章节双练测试' }).first()
  await item.getByRole('button', { name: '开始练习' }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.waitForTimeout(900)
  if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
  await page.keyboard.press('Enter')

  await page.keyboard.type('abandon')
  await page.waitForTimeout(400)
  await expect(page.getByRole('button', { name: '再练一次' })).toHaveCount(0)
  expect(await page.evaluate(() => JSON.parse(window.localStorage.getItem('wordDictationConfig') ?? '{}').isOpen)).toBe(true)

  await page.keyboard.type('abandon')
  await expect(page.getByRole('button', { name: '再练一次' })).toBeVisible({ timeout: 10000 })
})
