import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('typing 撤销错题', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('答对后删除该条错题记录', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '列表管理' }).click()

    await page.getByRole('button', { name: '导入 CSV' }).click()
    await page.getByPlaceholder('列表名称（默认 CSV 导入）').fill('撤销测试')
    await page.locator('textarea').fill('abandon,放弃\napple,苹果')
    await page.getByRole('button', { name: '导入', exact: true }).click()

    await page.getByRole('button', { name: '练习这个列表' }).click()
    await expect(page).toHaveURL(/\/$/)
    await page.waitForTimeout(800)
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
    await page.keyboard.press('Enter')

    // 第一词 abandon 打错再打对
    await page.keyboard.press('x')
    await page.waitForTimeout(450)
    await page.keyboard.type('abandon')
    await expect(page.getByRole('button', { name: '撤销错题 abandon' })).toBeVisible({ timeout: 5000 })

    // 撤销 → 跳回验证 → 答对 → 删除
    await page.getByRole('button', { name: '撤销错题 abandon' }).click()
    await expect(page.getByText(/验证中/)).toBeVisible()
    // 等跳转后的单词卡真正换成 abandon（释义为「放弃」）再输入
    await expect(page.getByText('放弃', { exact: true })).toBeVisible()
    await page.keyboard.type('abandon')
    await expect(page.getByText('已撤销「abandon」')).toBeVisible()
    await expect(page.getByRole('button', { name: '撤销错题 abandon' })).toHaveCount(0)

    // 原版错题本里没有这条记录
    await page.goto('/error-book')
    await expect(page.getByText('abandon', { exact: true })).toHaveCount(0)
  })
})
