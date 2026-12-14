import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

let listSeq = 0

const importAndStart = async (page: Page) => {
  const listName = `MD 面板键盘 ${++listSeq}`
  await page.goto('/markdown')
  await page.locator('textarea').fill('The **quick** brown **fox** jumps.')
  await page.locator('input[placeholder="词单名称（可留空）"]').fill(listName)
  await page.getByRole('button', { name: '导入并保存' }).click()

  const item = page.locator('li').filter({ hasText: listName }).first()
  await expect(item).toBeVisible()
  await item.getByRole('button', { name: '开始练习' }).click()
  await expect(page).toHaveURL(/\/$/)

  await page.waitForTimeout(800)
  if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
  await page.keyboard.press('Enter')
}

const activeRow = (page: Page, word: string) => page.locator('li[data-active="true"]').filter({ hasText: word })

test.describe('MD 最近正确 / 错题 键盘面板', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('↑ 选最近正确，Enter 加入；↓ 选错题，Enter 验证删除', async ({ page }) => {
    await importAndStart(page)

    // quick 零错误完成 → 最近正确
    await page.keyboard.type('quick')
    await expect(page.getByRole('button', { name: '加入 quick' })).toBeVisible({ timeout: 5000 })

    // 分隔线起点：↑ 选加入区最靠下一条
    await page.keyboard.press('ArrowUp')
    await expect(activeRow(page, 'quick')).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(page.getByText('已加入「错题本」')).toBeVisible()
    await expect(page.getByRole('button', { name: '加入 quick' })).toHaveCount(0)

    // fox 打错 → 最近错题
    await page.keyboard.press('z')
    await expect(page.getByRole('button', { name: '撤销 fox' })).toBeVisible({ timeout: 5000 })

    // ↓ 选撤销区最靠上一条，Enter 进入验证
    await page.keyboard.press('ArrowDown')
    await expect(activeRow(page, 'fox')).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(page.getByText(/验证中：fox/)).toBeVisible()
    await page.waitForTimeout(400)
    await page.keyboard.type('fox')
    await expect(page.getByText('已删除「fox」')).toBeVisible()
    await expect(page.getByRole('button', { name: '撤销 fox' })).toHaveCount(0)
  })

  test('切换 list rm 清空撤销候选，但保留最近正确', async ({ page }) => {
    await importAndStart(page)

    await page.keyboard.type('quick')
    await expect(page.getByRole('button', { name: '加入 quick' })).toBeVisible({ timeout: 5000 })
    await expect(page.getByTitle('查词：fox')).toBeVisible({ timeout: 5000 })

    await page.keyboard.press('z')
    await expect(page.getByRole('button', { name: '撤销 fox' })).toBeVisible({ timeout: 5000 })

    await page.getByLabel('选择错题本列表').selectOption({ index: 1 })
    await expect(page.getByRole('button', { name: '撤销 fox' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: '加入 quick' })).toBeVisible()
  })
})
