import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('阅读模式', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('导入文章 → 点词捕获上下文 → Markdown 列表可练习', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '阅读模式' }).click()

    await page.getByRole('button', { name: '导入文章' }).click()
    await page.locator('input[placeholder="标题（可留空，默认取正文首行）"]').fill('阅读测试文章')
    await page.locator('textarea').fill('The quick brown fox. A second sentence with abandon in it!\n\nAnother paragraph here.')
    await page.getByRole('button', { name: '导入', exact: true }).click()

    await expect(page.getByRole('heading', { name: '阅读测试文章' })).toBeVisible()
    await expect(page.getByText('A second sentence with abandon in it!')).toBeVisible()

    // 点击单词 → 浮层 → 加入上下文
    await page.getByRole('button', { name: 'abandon', exact: true }).first().click()
    await page.getByRole('button', { name: '加入上下文' }).click()
    await expect(page.getByText(/已加入|已在/).first()).toBeVisible()

    // Markdown 列表里出现「阅读生词」，并且可以练习
    await page.goto('/markdown')
    const item = page.locator('li').filter({ hasText: '阅读生词' }).first()
    await expect(item).toBeVisible()
    await item.getByRole('button', { name: '开始练习' }).click()
    await expect(page).toHaveURL(/\/$/)

    await page.waitForTimeout(800)
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
    await page.keyboard.press('Enter')
    await page.keyboard.type('abandon')

    await expect(page.getByRole('button', { name: '返回 Markdown 页' })).toBeVisible()
  })

  test('同一位置重复加入不会产生第二条单元', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '阅读模式' }).click()

    await page.getByRole('button', { name: '导入文章' }).click()
    await page.locator('input[placeholder="标题（可留空，默认取正文首行）"]').fill('去重测试')
    await page.locator('textarea').fill('Only one sentence with duplicate here.')
    await page.getByRole('button', { name: '导入', exact: true }).click()

    await page.getByRole('button', { name: 'duplicate', exact: true }).first().click()
    await page.getByRole('button', { name: '加入上下文' }).click()
    await expect(page.getByText(/已加入/).first()).toBeVisible()

    await page.getByRole('button', { name: '加入上下文' }).click()
    await expect(page.getByText(/已在《阅读生词》/).first()).toBeVisible()
  })
})
