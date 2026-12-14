import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('阅读模式选中朗读', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('点词面板提供朗读控件和翻译来源', async ({ page }) => {
    await page.route('https://api.mymemory.translated.net/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ responseData: { translatedText: '敏捷的' }, responseStatus: 200 }),
      })
    })

    await page.goto('/center')
    await page.getByRole('button', { name: '阅读模式', exact: true }).click()
    await page.getByRole('button', { name: '导入文章' }).click()
    await page.locator('input[placeholder="标题（可留空，默认取正文首行）"]').fill('朗读测试')
    await page.locator('textarea').fill('The quick brown fox. A second sentence with abandon in it!')
    await page.getByRole('button', { name: '导入', exact: true }).click()

    await expect(page.getByRole('heading', { name: '朗读测试' })).toBeVisible()
    const reader = page.locator('.allow-select').first()
    const before = await reader.evaluate((element) => getComputedStyle(element).fontSize)
    await page.getByRole('button', { name: '调整阅读字体大小' }).click()
    await expect.poll(() => reader.evaluate((element) => getComputedStyle(element).fontSize)).not.toBe(before)

    await page.getByRole('button', { name: 'abandon', exact: true }).first().click()
    await expect(page.getByRole('button', { name: '朗读选中内容' })).toBeVisible()
    await expect(page.getByText('自动')).toBeVisible()

    await page.getByLabel('翻译来源').selectOption('mymemory')
    await expect(page.getByText('敏捷的')).toBeVisible()
  })
})
