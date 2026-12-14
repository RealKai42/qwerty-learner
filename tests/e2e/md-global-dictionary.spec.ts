import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'
import path from 'node:path'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test('Markdown 目标词在本地词典缺失时回退全局词典', async ({ page }) => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')
  test.skip(!existsSync(path.resolve('public/dicts/global-dictionary.json')), '当前发布包不包含全局词典')
  await page.goto('/markdown')
  await page.locator('textarea').fill('They enjoy **freedom** every day.')
  await page.locator('input[placeholder="词单名称（可留空）"]').fill('freedom 全局词典测试')
  await page.getByRole('button', { name: '导入并保存' }).click()
  const item = page.locator('li').filter({ hasText: 'freedom 全局词典测试' }).first()
  await item.getByRole('button', { name: '开始练习' }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.waitForTimeout(900)
  if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
  await page.keyboard.press('Enter')
  await expect(page.getByText(/自由/)).toBeVisible({ timeout: 15000 })
})
