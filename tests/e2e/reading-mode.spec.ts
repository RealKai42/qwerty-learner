import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

/** 用 Range 精确选中 firstWord … lastWord，再触发 mouseup（模拟拖拽选中短语） */
const selectPhrase = async (page: Page, firstWord: string, lastWord: string) => {
  await expect(page.locator('p.whitespace-pre-wrap').first()).toBeVisible()
  await page.evaluate(
    ({ first, last }) => {
      const paragraph = document.querySelector('p.whitespace-pre-wrap') as HTMLElement
      const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT)
      const nodes: Text[] = []
      let node: Node | null = walker.nextNode()
      while (node) {
        nodes.push(node as Text)
        node = walker.nextNode()
      }
      const startNode = nodes.find((item) => item.data.includes(first)) as Text
      const endNode = nodes.find((item) => item.data.includes(last)) as Text
      const range = document.createRange()
      range.setStart(startNode, startNode.data.indexOf(first))
      range.setEnd(endNode, endNode.data.indexOf(last) + last.length)
      const selection = window.getSelection() as Selection
      selection.removeAllRanges()
      selection.addRange(range)
      paragraph.closest('.allow-select')?.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
    },
    { first: firstWord, last: lastWord },
  )
}

test.describe('阅读模式', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('导入文章 → 点词捕获上下文 → Markdown 列表可练习', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '阅读模式', exact: true }).click()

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
    await page.getByRole('button', { name: '阅读模式', exact: true }).click()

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

  test('全文搜索：短语/子串高亮、计数与导航', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '阅读模式', exact: true }).click()
    await page.getByRole('button', { name: '导入文章' }).click()
    await page.locator('input[placeholder="标题（可留空，默认取正文首行）"]').fill('搜索测试文章')
    await page.locator('textarea').fill('Alpha beta gamma. Beta delta epsilon.')
    await page.getByRole('button', { name: '导入', exact: true }).click()

    await page.getByRole('button', { name: '搜索全文' }).click()
    const input = page.locator('input[placeholder="搜索全文（支持短语）"]')
    await input.fill('beta')
    await expect(page.getByText('1/2', { exact: true })).toBeVisible()
    await expect(page.locator('mark')).toHaveCount(2)

    await page.getByRole('button', { name: '下一个匹配' }).click()
    await expect(page.getByText('2/2', { exact: true })).toBeVisible()

    await input.fill('ta delta')
    await expect(page.getByText('1/1', { exact: true })).toBeVisible()

    await input.fill('zzz')
    await expect(page.getByText('无结果', { exact: true })).toBeVisible()

    await page.getByRole('button', { name: '关闭搜索' }).click()
    await expect(page.locator('mark')).toHaveCount(0)
  })

  test('拖拽选中短语 → 按短语查词', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __openedUrl: string }
      w.__openedUrl = ''
      window.open = ((url: string) => {
        w.__openedUrl = String(url)
        return null
      }) as typeof window.open
    })

    await page.goto('/center')
    await page.getByRole('button', { name: '阅读模式', exact: true }).click()
    await page.getByRole('button', { name: '导入文章' }).click()
    await page.locator('input[placeholder="标题（可留空，默认取正文首行）"]').fill('短语测试')
    await page.locator('textarea').fill('I want to take off the coat.')
    await page.getByRole('button', { name: '导入', exact: true }).click()

    await selectPhrase(page, 'take', 'off')
    await expect(page.getByText('take off', { exact: true })).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(page.getByText('take off', { exact: true })).toHaveCount(0)
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe('')

    await selectPhrase(page, 'take', 'off')
    await page.getByRole('button', { name: 'Bing 查词' }).click()
    await expect.poll(() => page.evaluate(() => (window as unknown as { __openedUrl: string }).__openedUrl)).toContain('q=take%20off')
  })

  test('拖拽选中短语加入 Markdown 列表并练习', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '阅读模式', exact: true }).click()
    await page.getByRole('button', { name: '导入文章' }).click()
    await page.locator('input[placeholder="标题（可留空，默认取正文首行）"]').fill('短语加入测试')
    await page.locator('textarea').fill('I want to take off the coat.')
    await page.getByRole('button', { name: '导入', exact: true }).click()

    await selectPhrase(page, 'take', 'off')
    await page.getByRole('button', { name: '加入上下文' }).click()
    await expect(page.getByText(/已加入|已在/).first()).toBeVisible()
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe('')

    await page.goto('/markdown')
    const item = page.locator('li').filter({ hasText: '阅读生词' }).first()
    await expect(item).toBeVisible()
    await item.getByRole('button', { name: '开始练习' }).click()
    await expect(page).toHaveURL(/\/$/)

    await page.waitForTimeout(800)
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
    await page.keyboard.press('Enter')
    await page.keyboard.type('take off')
    await expect(page.getByRole('button', { name: '返回 Markdown 页' })).toBeVisible()
  })
})
test('从单词内部开始拖选也能选中短语', async ({ page }) => {
  await page.goto('/center')
  await page.getByRole('button', { name: '阅读模式', exact: true }).click()
  await page.getByRole('button', { name: '导入文章' }).click()
  await page.locator('input[placeholder="标题（可留空，默认取正文首行）"]').fill('拖拽单词测试')
  await page.locator('textarea').fill('The quick brown fox jumps.')
  await page.getByRole('button', { name: '导入', exact: true }).click()
  await expect(page.getByRole('heading', { name: '拖拽单词测试' })).toBeVisible()

  const start = await page.getByRole('button', { name: 'quick', exact: true }).first().boundingBox()
  const end = await page.getByRole('button', { name: 'brown', exact: true }).first().boundingBox()
  if (!start || !end) throw new Error('单词位置不存在')

  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
  await page.mouse.down()
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 10 })
  await page.mouse.up()

  expect((await page.evaluate(() => window.getSelection()?.toString()))?.length ?? 0).toBeGreaterThan(0)
  await expect(page.getByRole('button', { name: '加入上下文' })).toBeVisible()
  await expect(page.getByRole('button', { name: '加入上下文' })).toBeVisible()
})

test('阅读模式忽略代码块选择', async ({ page }) => {
  await page.goto('/center')
  await page.getByRole('button', { name: '阅读模式', exact: true }).click()
  await page.getByRole('button', { name: '导入文章' }).click()
  await page.locator('input[placeholder="标题（可留空，默认取正文首行）"]').fill('代码块测试')
  await page.locator('textarea').fill('Before the code.\n\n```js\nconst secret = 1\n```\n\nAfter the code.')
  await page.getByRole('button', { name: '导入', exact: true }).click()
  await expect(page.getByRole('heading', { name: '代码块测试' })).toBeVisible()

  const code = page.locator('pre', { hasText: 'const secret = 1' })
  await expect(code).toBeVisible()
  await expect(code).toHaveCSS('user-select', 'none')
  await expect(page.getByRole('button', { name: 'secret', exact: true })).toHaveCount(0)
})
