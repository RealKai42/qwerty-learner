import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('默认内容包', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('点击获取默认列表：下载到数据库，重复点击跳过', async ({ page }) => {
    test.slow()
    await page.goto('/center')
    await page.getByRole('button', { name: '列表管理' }).click()

    const download = page.getByTestId('download-default-lists')
    await download.click()

    await expect(page.getByText(/已添加 8 个，跳过 0 个/)).toBeVisible({ timeout: 15000 })
    await expect(page.getByRole('button', { name: /Linux 开发与运维/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /互联网惯用词与遗留词/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /CET4 例句与翻译/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /高考高频短语/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /教材谚语/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /上海阅读习语/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /熟词生义/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /人教版三年级/ })).toBeVisible()

    await download.click()
    await expect(page.getByText(/已添加 0 个，跳过 8 个/)).toBeVisible({ timeout: 15000 })
    await expect(page.getByRole('button', { name: /Linux 开发与运维/ })).toHaveCount(1)
  })
})
test.describe('列表章节归属', () => {
  test('直接创建的列表覆盖 Markdown 后可以分章切换', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '列表管理' }).click()
    await page.getByPlaceholder('新建列表名称').fill('无归属列表')
    await page.getByRole('button', { name: '新建列表' }).click()
    await page.getByRole('button', { name: '更多操作' }).click()
    await page.getByRole('button', { name: '覆盖追加' }).click()
    await page.locator('textarea').fill('I **cancel** the plan.\n// 我取消计划。\n\n---\n\nWe **adapt** to change.\n// 我们适应变化。')
    await page.getByRole('button', { name: /覆盖到/ }).click()
    await page.getByRole('button', { name: '关闭' }).click()
    await page.getByLabel('列表章节长度').fill('1')
    await page.getByRole('button', { name: /练习这个列表/ }).click()
    await expect(page).toHaveURL(/\/$/)
    await page.waitForTimeout(800)
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: /第 1 章/ })).toBeVisible()
    await page.getByRole('button', { name: /第 1 章/ }).click()
    await expect(page.getByRole('option', { name: /第 2 章/ })).toBeVisible()
    await page.getByRole('option', { name: /第 2 章/ }).click()
    await expect(page.getByRole('button', { name: /第 2 章/ })).toBeVisible()

    // 刷新后章节和列表练习归属仍然存在
    await page.reload()
    await page.waitForTimeout(800)
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: /第 2 章/ })).toBeVisible()
  })
})
