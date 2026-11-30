import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('Markdown 查词', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('点击非当前加粗词会用 Bing 词典查词', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __openedUrl: string }
      w.__openedUrl = ''
      window.open = ((url: string) => {
        w.__openedUrl = String(url)
        return null
      }) as typeof window.open
    })

    await page.goto('/markdown')
    await page.locator('textarea').fill('She **abandoned** the **plan**.')
    await page.locator('input[placeholder="词单名称（可留空）"]').fill('查词测试')
    await page.getByRole('button', { name: '导入并保存' }).click()

    const item = page.locator('li').filter({ hasText: '查词测试' }).first()
    await expect(item).toBeVisible()
    await item.getByRole('button', { name: '开始练习' }).click()
    await expect(page).toHaveURL(/\/$/)

    await page.waitForTimeout(800)
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(300)

    // 当前 token 是 abandoned，plan 是普通加粗词
    await page.getByTitle('查词：plan').click()
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __openedUrl: string }).__openedUrl))
      .toContain('cn.bing.com/dict/search?q=plan')
  })
})
