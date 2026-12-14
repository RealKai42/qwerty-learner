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

  test('开始页可以看到固定卡与列表槽位', async ({ page }) => {
    await page.goto('/center')
    await expect(page.getByRole('heading', { name: '开始' })).toBeVisible()

    await expect(page.getByTestId('start-card-md')).toBeVisible()
    await expect(page.getByTestId('start-card-text')).toBeVisible()
    await expect(page.getByTestId('start-card-reading')).toBeVisible()
    await expect(page.getByTestId('start-slot-bind').first()).toBeVisible()
  })

  test('空槽位可以打开列表选择器', async ({ page }) => {
    await page.goto('/center')
    await page.getByTestId('start-slot-bind').first().click()
    await expect(page.getByText('选择要绑定的列表')).toBeVisible()
  })

  test('从开始页进入 Markdown 单元练习', async ({ page }) => {
    await page.goto('/center')
    await page.getByTestId('start-card-md').click()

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
    expect(preview).toContain('<h2>')
    expect(preview).toContain('Unit')
    await expect(page.locator('h2').first()).toHaveText('Unit 1')
    expect(preview).toContain('<ul>')
    expect((preview.match(/<mark/g) || []).length).toBe(4)
    expect(preview).toContain('>abandoned</mark>')
  })

  test('没有译文时仍保留固定翻译位', async ({ page }) => {
    await page.goto('/markdown')
    await page.locator('textarea').fill('## Unit 1\n\nA **cancel** button.')
    await page.locator('input[placeholder="词单名称（可留空）"]').fill('无译文测试')
    await page.getByRole('button', { name: '导入并保存' }).click()
    const item = page.locator('li').filter({ hasText: '无译文测试' }).first()
    await item.getByRole('button', { name: '开始练习' }).click()
    await page.waitForTimeout(800)
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(300)

    const slot = page.getByTestId('md-translation-slot')
    await expect(slot).toBeVisible()
    const box = await slot.boundingBox()
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(40)
  })
  test('普通代码块显示语言名和复制按钮', async ({ page }) => {
    await page.goto('/markdown')
    await page.locator('textarea').fill('## Disk\n\n```bash\ndf -h\n```\n\nShe **abandoned** the plan.')

    const block = page.locator('[data-testid="code-block"]').first()
    await expect(block).toBeVisible()
    await expect(block.getByText('bash')).toBeVisible()
    await expect(block.getByRole('button', { name: '复制代码' })).toBeVisible()
    await expect(block).toContainText('df -h')
  })
  test('逐词练习、打错不回溯、结果页属于 Markdown 分支', async ({ page }) => {
    const item = await importSample(page, '验收词单')
    await item.getByRole('button', { name: '开始练习' }).click()
    await expect(page).toHaveURL(/\/$/)

    await expect(page.locator('.markdown-body')).toContainText('Unit 1')
    await expect.poll(() => activeWord(page)).toBe('abandoned')

    // 任意键开始后输入第一个词
    await page.keyboard.press('Enter')
    await page.waitForTimeout(300)
    await page.keyboard.type('abandoned', { delay: 30 })
    await expect(page.locator('.markdown-body strong', { hasText: 'abandoned' })).toHaveClass(/text-green-600/)
    await expect.poll(() => activeWord(page)).toBe('contributed')
    await page.waitForTimeout(300)

    // 打错只重打当前词，不回滚到单元第一个词
    await page.keyboard.type('x')
    await page.waitForTimeout(600)
    await expect.poll(() => activeWord(page)).toBe('contributed')

    // 逐个词推进（每一步等组件切换完成再输入，避免抢跑丢字符）
    await page.keyboard.type('contributed', { delay: 20 })
    await expect.poll(() => activeWord(page)).toBe('acknowledge')
    await page.waitForTimeout(300)
    await page.keyboard.type('acknowledge', { delay: 20 })
    await expect(page.locator('.markdown-body')).toContainText('Unit 2')

    await expect.poll(() => activeWord(page)).toBe('consequence')
    await page.waitForTimeout(300)
    await page.keyboard.type('consequence', { delay: 30 })
    await expect(page.getByRole('button', { name: '返回 Markdown 页' })).toBeVisible({ timeout: 15000 })
    await expect(page.getByRole('button', { name: '下一章节' })).toHaveCount(0)

    await page.getByRole('button', { name: '返回 Markdown 页' }).click()
    await expect(page).toHaveURL(/\/markdown$/)
    await expect(page.locator('li').filter({ hasText: '验收词单' })).toBeVisible()
  })
})
