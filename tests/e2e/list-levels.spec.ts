import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('词单活跃等级', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('练习更新等级统计，手动改等级清零连续', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '列表管理' }).click()

    await page.getByRole('button', { name: '导入 CSV' }).click()
    await page.getByPlaceholder('列表名称（默认 CSV 导入）').fill('等级测试')
    await page.locator('textarea').fill('abandon,放弃')
    await page.getByRole('button', { name: '导入', exact: true }).click()
    await expect(page.getByRole('button', { name: /等级测试/ }).first()).toBeVisible()

    await page.getByRole('button', { name: '练习这个列表' }).click()
    await expect(page).toHaveURL(/\/$/)
    await page.waitForTimeout(800)
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
    await page.keyboard.press('Enter')
    await page.keyboard.type('abandon')
    await page.waitForTimeout(800)

    await page.goto('/center')
    await page.getByRole('button', { name: '列表管理' }).click()
    await expect(page.getByText(/打字 Lv 0 · 连续 1/)).toBeVisible()

    await page.getByRole('combobox', { name: '设置 abandon 的等级' }).selectOption('3')
    await expect(page.getByText(/打字 Lv 3 · 连续 0/)).toBeVisible()
  })
})
