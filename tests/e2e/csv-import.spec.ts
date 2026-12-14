import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'
import path from 'node:path'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('CSV 导入', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('从 CSV 文本新建词单并练习', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '列表管理' }).click()
    await page.getByRole('button', { name: '导入 CSV' }).click()

    await page.getByPlaceholder('列表名称（默认 CSV 导入）').fill('CSV 测试')
    await page.locator('textarea').fill('abandon,放弃；抛弃\napple,苹果')
    await page.getByRole('button', { name: '导入', exact: true }).click()

    await expect(page.getByRole('button', { name: /CSV 测试/ }).first()).toBeVisible()
    await expect(page.getByText('abandon', { exact: true })).toBeVisible()
    await expect(page.getByText('放弃；抛弃')).toBeVisible()

    await page.getByRole('button', { name: '练习这个列表' }).click()
    await expect(page).toHaveURL(/\/$/)
    await page.waitForTimeout(800)
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
    await page.keyboard.press('Enter')
    await page.keyboard.type('abandon')
    await expect(page.getByText('apple', { exact: true })).toBeVisible()
  })
  test('纯单词 CSV：逗号分隔的多个词', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '列表管理' }).click()
    await page.getByRole('button', { name: '导入 CSV' }).click()

    await page.getByPlaceholder('列表名称（默认 CSV 导入）').fill('纯单词测试')
    await page.getByRole('radio', { name: /纯单词/ }).check()
    await page.locator('textarea').fill('abandon,apple\nbanana')
    await page.getByRole('button', { name: '导入', exact: true }).click()

    await expect(page.getByRole('button', { name: /纯单词测试/ }).first()).toBeVisible()
    await expect(page.getByText('3 条')).toBeVisible()
    await expect(page.getByText('banana', { exact: true })).toBeVisible()
  })
  test('手动添加单词到当前列表', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '列表管理' }).click()

    await page.getByRole('button', { name: '导入 CSV' }).click()
    await page.getByPlaceholder('列表名称（默认 CSV 导入）').fill('手动添加测试')
    await page.locator('textarea').fill('apple,苹果')
    await page.getByRole('button', { name: '导入', exact: true }).click()

    await page.getByPlaceholder('手动添加：单词 或 单词,释义').fill('banana,香蕉')
    await page.getByRole('button', { name: '添加单词' }).click()

    await expect(page.getByText('2 条')).toBeVisible()
    await expect(page.getByText('banana', { exact: true })).toBeVisible()
    await expect(page.getByText('香蕉')).toBeVisible()
  })

  test('CSV 追加到当前列表', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '列表管理' }).click()

    await page.getByRole('button', { name: '导入 CSV' }).click()
    await page.getByPlaceholder('列表名称（默认 CSV 导入）').fill('追加测试')
    await page.locator('textarea').fill('apple,苹果')
    await page.getByRole('button', { name: '导入', exact: true }).click()

    await page.getByRole('button', { name: '导入 CSV' }).click()
    await page.getByRole('checkbox', { name: /追加到当前列表/ }).check()
    await page.locator('textarea').fill('banana,香蕉')
    await page.getByRole('button', { name: '导入', exact: true }).click()

    await expect(page.getByText('2 条')).toBeVisible()
    await expect(page.getByText('banana', { exact: true })).toBeVisible()
  })
})

test('CSV 空白释义从全局词典回填', async ({ page }) => {
  test.skip(!existsSync(path.resolve('public/dicts/global-dictionary.json')), '当前发布包不包含全局词典')
  await page.goto('/center')
  await page.getByRole('button', { name: '列表管理' }).click()
  await page.getByRole('button', { name: '导入 CSV' }).click()

  await page.getByPlaceholder('列表名称（默认 CSV 导入）').fill('全局回填测试')
  await page.locator('textarea').fill('freedom,')
  await page.getByRole('button', { name: '导入', exact: true }).click()
  await page.getByRole('button', { name: '练习这个列表' }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.waitForTimeout(800)
  if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
  await page.keyboard.press('Enter')

  await expect(page.getByText(/自由/)).toBeVisible({ timeout: 15000 })
})
