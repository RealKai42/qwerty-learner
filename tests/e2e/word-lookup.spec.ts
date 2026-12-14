import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

const stubWindowOpen = async (page: Page) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __openedUrl: string }
    w.__openedUrl = ''
    window.open = ((url: string) => {
      w.__openedUrl = String(url)
      return null
    }) as typeof window.open
  })
}

const openedUrl = (page: Page) => page.evaluate(() => (window as unknown as { __openedUrl: string }).__openedUrl)

test.describe('点击查词', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('typing：点击当前正在练的单词', async ({ page }) => {
    await stubWindowOpen(page)

    await page.goto('/center')
    await page.getByRole('button', { name: '单词列表' }).click()
    await page.getByRole('tab', { name: '词库单词' }).click()

    const listDialog = page.getByRole('dialog').filter({ hasText: '单词列表' })
    await listDialog.getByPlaceholder('搜索单词或释义').fill('abandon')
    await listDialog.getByTitle('加入词单').first().click()

    const picker = page.getByRole('dialog').filter({ has: page.getByPlaceholder('新建词单并加入') })
    await picker.getByPlaceholder('新建词单并加入').fill('查词测试')
    await picker.getByRole('button', { name: '新建' }).click()
    await picker.getByRole('button', { name: '关闭', exact: true }).click()

    await listDialog.getByRole('tab', { name: '我的词单' }).click()
    await listDialog
      .getByRole('button', { name: /查词测试/ })
      .first()
      .click()
    await listDialog.getByRole('button', { name: '练习这个词单' }).click()
    await expect(page).toHaveURL(/\/$/)

    await page.waitForTimeout(800)
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
    await page.keyboard.press('Enter')

    await page.getByTitle('点击查词').first().click()
    await expect.poll(() => openedUrl(page)).toContain('cn.bing.com/dict/search?q=abandon')
  })

  test('Markdown：点击当前正在练的加粗词', async ({ page }) => {
    await stubWindowOpen(page)

    await page.goto('/markdown')
    await page.locator('textarea').fill('She **abandoned** the plan.')
    await page.locator('input[placeholder="词单名称（可留空）"]').fill('查词 MD')
    await page.getByRole('button', { name: '导入并保存' }).click()

    const item = page.locator('li').filter({ hasText: '查词 MD' }).first()
    await expect(item).toBeVisible()
    await item.getByRole('button', { name: '开始练习' }).click()
    await expect(page).toHaveURL(/\/$/)

    await page.waitForTimeout(800)
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
    await page.keyboard.press('Enter')

    await page.getByTitle('点击查词').first().click()
    await expect.poll(() => openedUrl(page)).toContain('cn.bing.com/dict/search?q=abandoned')
  })
})
