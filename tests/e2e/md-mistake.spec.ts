import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

let listSeq = 0

const importAndStart = async (page: Page) => {
  const listName = `MD 错题测试 ${++listSeq}`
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
  return listName
}

const captureQuick = async (page: Page) => {
  await page.keyboard.press('x')
  await page.waitForTimeout(450)
  await page.keyboard.type('quick')
  await expect(page.getByRole('button', { name: '删除错题 quick' })).toBeVisible({ timeout: 5000 })
}

const openMistakeList = async (page: Page) => {
  await page.goto('/center')
  await page.getByRole('button', { name: '列表管理' }).click()
  await page
    .getByRole('button', { name: /错题本/ })
    .first()
    .click()
}

test.describe('MD 错题列表化', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('打错的词进入错题本列表', async ({ page }) => {
    await importAndStart(page)
    await captureQuick(page)

    await openMistakeList(page)
    await expect(page.getByText('quick', { exact: true })).toBeVisible()
  })

  test('验证答对后删除条目', async ({ page }) => {
    await importAndStart(page)
    await captureQuick(page)

    await page.getByRole('button', { name: '删除错题 quick' }).click()
    await expect(page.getByText(/验证中/)).toBeVisible()
    await page.keyboard.type('quick')
    await expect(page.getByText('已删除「quick」')).toBeVisible()

    await openMistakeList(page)
    await expect(page.getByText('quick', { exact: true })).toHaveCount(0)
  })

  test('验证答错时保留条目', async ({ page }) => {
    await importAndStart(page)
    await captureQuick(page)

    await page.getByRole('button', { name: '删除错题 quick' }).click()
    await expect(page.getByText(/验证中/)).toBeVisible()

    // 故意打错再打对：wrongCount > 0，验证不通过
    await page.keyboard.press('z')
    await page.waitForTimeout(450)
    await page.keyboard.type('quick')
    await expect(page.getByText('验证未通过，未删除')).toBeVisible()

    await openMistakeList(page)
    await expect(page.getByText('quick', { exact: true })).toBeVisible()
  })
})
