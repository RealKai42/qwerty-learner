import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

let listSeq = 0

const importAndStart = async (page: Page) => {
  const listName = `MD 默写 ${++listSeq}`
  await page.goto('/markdown', { waitUntil: 'domcontentloaded' })
  await page.locator('textarea').fill('The **quick** brown **fox** jumps.')
  await page.locator('input[placeholder="词单名称（可留空）"]').fill(listName)
  await page.getByRole('button', { name: '导入并保存' }).click()

  const item = page.locator('li').filter({ hasText: listName }).first()
  await expect(item).toBeVisible()
  await item.getByRole('button', { name: '开始练习' }).click()
  await expect(page).toHaveURL(/\/$/)

  await page.waitForTimeout(900)
  if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
  await page.keyboard.press('Enter')
  await page.waitForTimeout(200)
}

test.describe('MD 默写模式', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('全部 token 遮罩；当前词逐字母揭示；完成后恢复；选区和查词用真实文本', async ({ page }) => {
    await importAndStart(page)

    await page.keyboard.press('Control+v')
    await page.waitForTimeout(200)

    const quick = page.getByTitle('查词：quick')
    const fox = page.getByTitle('查词：fox')
    await expect(quick).toBeVisible()
    await expect(quick.locator('[data-masked="true"]')).toHaveCount(5)
    await expect(fox.locator('[data-masked="true"]')).toHaveCount(3)

    // 真实文本仍然连续
    const sentenceText = await page.evaluate(() => document.querySelector('.markdown-body')?.textContent ?? '')
    expect(sentenceText).toContain('The quick brown fox jumps.')

    // 拖选复制得到真实句子
    const selected = await page.evaluate(() => {
      const body = document.querySelector('.markdown-body')
      if (!body) return ''
      const range = document.createRange()
      range.selectNodeContents(body)
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
      return selection?.toString() ?? ''
    })
    expect(selected).toContain('The quick brown fox jumps.')

    // 点击遮罩词仍然查词
    await page.evaluate(() => {
      window.open = ((url: string | URL) => {
        const openedWindow = window as unknown as { __opened: string }
        openedWindow.__opened = String(url)
        return null
      }) as typeof window.open
    })
    await fox.click()
    const opened = await page.evaluate(() => (window as unknown as { __opened?: string }).__opened ?? '')
    expect(opened).toContain('fox')

    // 当前词逐字母揭示
    await page.keyboard.type('q')
    await expect(quick.locator('[data-masked="false"]')).toHaveCount(1)
    await expect(quick.locator('[data-masked="true"]')).toHaveCount(4)

    // 完成当前词 → 当前词恢复完整，下一词接替
    await page.keyboard.type('uick')
    await expect(quick).toHaveText('quick')
    await expect(fox.locator('[data-masked="true"]')).toHaveCount(3)
  })
})
