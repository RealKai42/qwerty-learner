import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('Markdown 多例句', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('多例句、多行译文与每单元抓取量', async ({ page }) => {
    await page.goto('/markdown')
    const source = [
      '<!-- @read all -->',
      '',
      'First **abandoned** plan.',
      'Second **abandon** house.',
      '',
      '// 第一句译文。',
      '// 第二句译文。',
    ].join('\n')
    await page.locator('textarea').fill(source)
    await page.locator('input[placeholder="词单名称（可留空）"]').fill('多例句测试')
    await page.getByRole('button', { name: '导入并保存' }).click()

    const item = page.locator('li').filter({ hasText: '多例句测试' }).first()
    await item.getByRole('button', { name: '开始练习' }).click()
    await expect(page).toHaveURL(/\/$/)
    await page.waitForTimeout(800)
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()

    await expect(page.locator('.markdown-body')).toContainText('First abandoned plan.')
    await expect(page.locator('.markdown-body')).toContainText('Second abandon house.')
    await expect(page.getByText('第一句译文。')).toBeVisible()
    await expect(page.getByText('第二句译文。')).toBeVisible()

    await page.keyboard.press('Enter')
    await page.waitForTimeout(300)
    await page.getByRole('button', { name: 'Markdown 练习设置' }).click()
    await page.getByTestId('md-max-tokens').selectOption('1')
    await page.waitForTimeout(400)

    await page.keyboard.type('abandoned', { delay: 30 })
    await expect(page.getByRole('button', { name: '返回 Markdown 页' })).toBeVisible({ timeout: 10000 })
  })
})
