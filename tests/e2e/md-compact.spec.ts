import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173', viewport: { width: 1000, height: 669 } })

test.describe('MD 窄屏/高缩放适配', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('1000x669：Header 不换行、Progress 居中、Speed 让位、无全局滚动', async ({ page }) => {
    await page.goto('/markdown')
    await page.locator('textarea').fill('The **quick** brown fox jumps over the lazy dog.\n// 敏捷的棕色狐狸跳过了那只懒狗。')
    await page.locator('input[placeholder="词单名称（可留空）"]').fill('窄屏适配测试')
    await page.getByRole('button', { name: '导入并保存' }).click()

    const item = page.locator('li').filter({ hasText: '窄屏适配测试' }).first()
    await expect(item).toBeVisible()
    await item.getByRole('button', { name: '开始练习' }).click()
    await expect(page).toHaveURL(/\/$/)

    await page.waitForTimeout(800)
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(300)

    const headerHeight = await page.locator('header').evaluate((element) => element.getBoundingClientRect().height)
    expect(headerHeight).toBeLessThan(100)

    const progress = await page.getByTestId('typing-progress').boundingBox()
    if (!progress) throw new Error('progress missing')
    expect(Math.abs(progress.x + progress.width / 2 - 500)).toBeLessThanOrEqual(2)

    await expect(page.locator('.typing-speed')).toHaveCSS('display', 'none')

    const pageSize = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }))
    expect(pageSize.scrollHeight).toBeLessThanOrEqual(pageSize.innerHeight + 1)

    await expect(page.getByText('敏捷的棕色狐狸跳过了那只懒狗。')).toBeVisible()
  })
})
