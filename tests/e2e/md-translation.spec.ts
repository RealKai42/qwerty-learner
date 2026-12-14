import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

let listSeq = 0

const importAndStart = async (page: Page, unit: string) => {
  const listName = `MD 翻译 ${++listSeq}`
  await page.goto('/markdown', { waitUntil: 'domcontentloaded' })
  await page.locator('textarea').fill(unit)
  await page.locator('input[placeholder="词单名称（可留空）"]').fill(listName)
  await page.getByRole('button', { name: '导入并保存' }).click()

  const item = page.locator('li').filter({ hasText: listName }).first()
  await expect(item).toBeVisible()
  await item.getByRole('button', { name: '开始练习' }).click()
  await expect(page).toHaveURL(/\/$/)

  await page.waitForTimeout(900)
  if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  return listName
}

test.describe('MD 翻译与上下文释义', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem('currentDict', 'cet4'))
  })
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('音标与翻译同行；@ 规则覆盖官方第一项；代码块 // 保留；Ctrl+Shift+V 受控', async ({ page }) => {
    const unit = [
      '## Unit 1',
      'They **abandon** the plan.',
      '```js',
      '// this is a code comment',
      'const value = 1 // inline',
      '```',
      '// 他们放弃了计划。@abandon:放任;',
    ].join('\n')
    await importAndStart(page, unit)

    await expect(page.getByText('放任')).toBeVisible()
    await expect(page.getByText('他们放弃了计划。')).toBeVisible()
    await expect(page.getByText('// this is a code comment')).toBeVisible()
    await expect(page.getByText('const value = 1 // inline')).toBeVisible()

    await page.keyboard.press('Control+Shift+V')
    await expect(page.getByText('放任')).toHaveCount(0)
    await expect(page.getByText('他们放弃了计划。')).toHaveCount(0)
    // 恢复默认显示，避免同一 worker 的后续测试受状态影响。
    await page.keyboard.press('Control+Shift+V')
  })

  test('无 @ 时回退官方第一项；代码块 // 缺末尾翻译行时警告但继续导入', async ({ page }) => {
    const unit = ['## Unit 1', 'They **abandon** the plan.', '```js', '// this is a code comment', '```'].join('\n')

    await page.goto('/markdown', { waitUntil: 'domcontentloaded' })
    // 隔离前一个用例留下的 React 显示状态。
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.locator('textarea').fill(unit)
    await page.locator('input[placeholder="词单名称（可留空）"]').fill('MD 翻译警告')
    await page.getByRole('button', { name: '导入并保存' }).click()
    await expect(page.getByText(/不可控/)).toBeVisible()

    const item = page.locator('li').filter({ hasText: 'MD 翻译警告' }).first()
    await expect(item).toBeVisible()
    await item.getByRole('button', { name: '开始练习' }).click()
    await expect(page).toHaveURL(/\/$/)
    await page.waitForTimeout(900)
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(300)

    await expect(page.getByText(/放弃/)).toBeVisible({ timeout: 20000 })
    await expect(page.getByText('// this is a code comment')).toBeVisible()
  })
})
