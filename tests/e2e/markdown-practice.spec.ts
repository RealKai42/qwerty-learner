import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

/**
 * Markdown 单元练习 & 单词列表中心的端到端用例。
 *
 * 与其它指向线上站点的用例不同，这两块功能依赖本地数据库与新路由，
 * 因此默认跳过，只有显式开启时才跑：
 *
 *   E2E_LOCAL=1 yarn test:e2e tests/e2e/markdown-practice.spec.ts
 *
 * 运行前请先启动本地 dev server（默认 http://127.0.0.1:5173），
 * 可用 E2E_BASE_URL 覆盖端口。
 */
test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

const SAMPLE = `## Unit 1

She **abandoned** the plan without a word.

- They **contributed** a lot.
- We should **acknowledge** the difficulty.

---

## Unit 2

The **consequence** was severe.`

const activeWord = (page: Page) =>
  page.evaluate(() => {
    const el = document.querySelector('.markdown-body [class*="bg-indigo-100"]')
    return el ? (el.textContent || '').trim() : ''
  })

const importSample = async (page: Page, name: string) => {
  await page.goto('/markdown')
  await page.locator('textarea').fill(SAMPLE)
  await page.locator('input[placeholder="词单名称（可留空）"]').fill(name)
  await page.getByRole('button', { name: '导入并保存' }).click()
  const item = page.locator('li').filter({ hasText: name }).first()
  await expect(item).toBeVisible()
  return item
}

test.describe('功能中心', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('总览可以看到本次新增的全部入口', async ({ page }) => {
    await page.goto('/center')
    await expect(page.getByRole('heading', { name: '学习工具' })).toBeVisible()

    await expect(page.getByRole('button', { name: '词库单词' })).toBeVisible()
    await expect(page.getByRole('button', { name: '生词本' })).toBeVisible()
    await expect(page.getByRole('button', { name: '我的词单' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Markdown 单元练习' })).toBeVisible()
  })

  test('从总览进入单词列表并定位到对应 Tab', async ({ page }) => {
    await page.goto('/center')
    await expect(page.getByRole('heading', { name: '学习工具' })).toBeVisible()
    await page.getByRole('button', { name: '我的词单' }).click()

    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText('单词列表')).toBeVisible()
    await expect(dialog.getByRole('tab', { name: '我的词单' })).toHaveAttribute('aria-selected', 'true')
  })

  test('从总览进入 Markdown 单元练习', async ({ page }) => {
    await page.goto('/center')
    await expect(page.getByRole('heading', { name: '学习工具' })).toBeVisible()
    await page.getByRole('button', { name: 'Markdown 单元练习' }).click()

    await expect(page).toHaveURL(/\/markdown$/)
    await expect(page.getByRole('heading', { name: 'Markdown 单元练习' })).toBeVisible()
  })
})

test.describe('Markdown 单元练习', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('导入时解析单元与练习词', async ({ page }) => {
    await page.goto('/markdown')
    await page.locator('textarea').fill(SAMPLE)

    await expect(page.getByText('2 个可练习单元 · 4 个练习词')).toBeVisible()

    const preview = await page.locator('.markdown-body').evaluateAll((els) => els.map((el) => el.innerHTML).join('\n'))
    expect(preview).toContain('<h2>Unit 1</h2>')
    expect(preview).toContain('<ul>')
    expect((preview.match(/<mark/g) || []).length).toBe(4)
    expect(preview).toContain('>abandoned</mark>')
  })

  test('逐词练习、打错不回溯、结果页属于 Markdown 分支', async ({ page }) => {
    const item = await importSample(page, '验收词单')
    await item.getByRole('button', { name: '开始练习' }).click()
    await expect(page).toHaveURL(/\/$/)

    await expect(page.locator('.markdown-body')).toContainText('Unit 1')
    await expect.poll(() => activeWord(page)).toBe('abandoned')

    // 任意键开始后输入第一个词
    await page.keyboard.press('a')
    await page.keyboard.type('abandoned', { delay: 30 })
    await expect(page.locator('.markdown-body strong', { hasText: 'abandoned' })).toHaveClass(/text-green-600/)
    await expect.poll(() => activeWord(page)).toBe('contributed')

    // 打错只重打当前词，不回滚到单元第一个词
    await page.keyboard.type('x')
    await page.waitForTimeout(600)
    await expect.poll(() => activeWord(page)).toBe('contributed')

    // 逐个词推进（每一步等组件切换完成再输入，避免抢跑丢字符）
    await page.keyboard.type('contributed', { delay: 20 })
    await expect.poll(() => activeWord(page)).toBe('acknowledge')
    await page.keyboard.type('acknowledge', { delay: 20 })
    await expect(page.locator('.markdown-body')).toContainText('Unit 2')

    await expect.poll(() => activeWord(page)).toBe('consequence')
    await page.keyboard.type('consequence', { delay: 30 })
    await expect(page.getByRole('button', { name: '返回 Markdown 页' })).toBeVisible({ timeout: 15000 })
    await expect(page.getByRole('button', { name: '下一章节' })).toHaveCount(0)

    await page.getByRole('button', { name: '返回 Markdown 页' }).click()
    await expect(page).toHaveURL(/\/markdown$/)
    await expect(page.locator('li').filter({ hasText: '验收词单' })).toBeVisible()
  })
})
