import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

let listSeq = 0

const importAndStart = async (page: Page) => {
  const listName = `MD 当前词撤销 ${++listSeq}`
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

const captureCurrentMistake = async (page: Page) => {
  await page.keyboard.press('z')
  await expect(page.getByRole('button', { name: '撤销 quick' })).toBeVisible({ timeout: 5000 })
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/验证中：quick/)).toBeVisible()
  await page.waitForTimeout(400)
}

test.describe('MD 当前词撤销分支', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('当前词撤销成功：删除条目并自动推进到下一词', async ({ page }) => {
    await importAndStart(page)
    await captureCurrentMistake(page)

    await page.keyboard.type('quick')
    await expect(page.getByText('已删除「quick」')).toBeVisible()
    await expect(page.getByTitle('查词：fox')).toBeVisible({ timeout: 5000 })
    await expect(page.getByRole('button', { name: '撤销 quick' })).toHaveCount(0)
  })

  test('当前词撤销失败：保留条目、重置当前词、不重复追加', async ({ page }) => {
    await importAndStart(page)
    await captureCurrentMistake(page)

    await page.keyboard.press('x')
    await page.waitForTimeout(450)
    await page.keyboard.type('quick')
    await expect(page.getByText('验证未通过，未删除')).toBeVisible()
    await expect(page.getByRole('button', { name: '撤销 quick' })).toHaveCount(1)
    await expect(page.getByTitle('查词：quick')).toBeVisible()
  })
})
