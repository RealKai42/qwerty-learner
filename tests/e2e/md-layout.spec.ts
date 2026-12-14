import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('MD 大词版式', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('大词在上、MD 卡片内部滚动、译文 sticky、无全局滚动', async ({ page }) => {
    const code = Array.from({ length: 16 }, (_, index) => `const v${index} = compute(${index})`).join('\n')
    const unit = `## Unit 1\nThe **quick** fox jumps.\n\n\`\`\`js\n${code}\n\`\`\`\n// 敏捷的狐狸跳过了那只懒狗。`

    await page.goto('/markdown')
    await page.locator('textarea').fill(unit)
    await page.locator('input[placeholder="词单名称（可留空）"]').fill('MD 大词版式测试')
    await page.getByRole('button', { name: '导入并保存' }).click()

    const item = page.locator('li').filter({ hasText: 'MD 大词版式测试' }).first()
    await expect(item).toBeVisible()
    await item.getByRole('button', { name: '开始练习' }).click()
    await expect(page).toHaveURL(/\/$/)

    await page.waitForTimeout(800)
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
    await page.keyboard.press('Enter')

    await expect(page.getByTitle('点击查词')).toBeVisible()

    const pageSize = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }))
    expect(pageSize.scrollHeight).toBeLessThanOrEqual(pageSize.innerHeight + 1)

    await expect(page.getByText('敏捷的狐狸跳过了那只懒狗。')).toBeVisible()

    const content = page.locator('.allow-select').first()
    await content.evaluate((element) => {
      element.scrollTop = element.scrollHeight
    })
    await expect(page.getByText('敏捷的狐狸跳过了那只懒狗。')).toBeVisible()
  })
})
