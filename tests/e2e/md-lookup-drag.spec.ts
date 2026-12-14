import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

const importAndStart = async (page: Page) => {
  await page.goto('/markdown')
  await page.locator('textarea').fill('The **quick** brown fox jumps.')
  await page.locator('input[placeholder="词单名称（可留空）"]').fill('MD 查词拖选测试')
  await page.getByRole('button', { name: '导入并保存' }).click()

  const item = page.locator('li').filter({ hasText: 'MD 查词拖选测试' }).first()
  await expect(item).toBeVisible()
  await item.getByRole('button', { name: '开始练习' }).click()
  await expect(page).toHaveURL(/\/$/)

  await page.waitForTimeout(800)
  if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
  await page.keyboard.press('Enter')
}

test.describe('MD 查词与拖选', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('普通单词可查词，拖选加入错题本并追加到队尾', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __openedUrl: string }
      w.__openedUrl = ''
      window.open = ((url: string) => {
        w.__openedUrl = String(url)
        return null
      }) as typeof window.open
    })

    await importAndStart(page)

    await page.getByTitle('查词：brown').click()
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __openedUrl: string }).__openedUrl))
      .toContain('cn.bing.com/dict/search?q=brown')

    const brown = await page.getByTitle('查词：brown').boundingBox()
    const fox = await page.getByTitle('查词：fox').boundingBox()
    if (!brown || !fox) throw new Error('missing word spans')

    await page.mouse.move(brown.x + 4, brown.y + brown.height / 2)
    await page.mouse.down()
    await page.mouse.move(fox.x + fox.width - 4, fox.y + fox.height / 2, { steps: 12 })
    await page.mouse.up()

    await expect(page.getByText(/已记入「错题本」/)).toBeVisible()

    // 队尾追加：打开单词列表抽屉应看到短语
    await page.locator('button.fixed.left-0').click()
    await expect(page.getByText('brown fox', { exact: true })).toBeVisible()

    // 持久化目标：错题本列表里有这条
    await page.goto('/center')
    await page.getByRole('button', { name: '列表管理' }).click()
    await page
      .getByRole('button', { name: /错题本/ })
      .first()
      .click()
    await expect(page.getByText('brown fox', { exact: true })).toBeVisible()
  })
})
