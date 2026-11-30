import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('错词加练', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('把打错的词追加到队尾，并在同一轮里再练一次', async ({ page }) => {
    // 建一个只有 1 个词的词单
    await page.goto('/center')
    await page.getByRole('button', { name: '词库单词' }).click()

    const listDialog = page.getByRole('dialog').filter({ hasText: '单词列表' })
    await listDialog.getByPlaceholder('搜索单词或释义').fill('abandon')
    await listDialog.getByTitle('加入词单').first().click()

    const picker = page.getByRole('dialog').filter({ has: page.getByPlaceholder('新建词单并加入') })
    await picker.getByPlaceholder('新建词单并加入').fill('加练测试')
    await picker.getByRole('button', { name: '新建' }).click()
    await picker.getByRole('button', { name: '关闭', exact: true }).click()

    await listDialog.getByRole('tab', { name: '我的词单' }).click()
    await listDialog
      .getByRole('button', { name: /加练测试/ })
      .first()
      .click()
    await listDialog.getByRole('button', { name: '练习这个词单' }).click()
    await expect(page).toHaveURL(/\/$/)

    await page.waitForTimeout(800)
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
    await page.keyboard.press('Enter')

    // 打开开关
    await page.getByRole('button', { name: '错词加练' }).click()

    // 打错一个字符 → 出现「加练 1」
    await page.keyboard.press('x')
    await expect(page.getByRole('button', { name: '加练 1' })).toBeVisible()
    await page.getByRole('button', { name: '加练 1' }).click()
    await expect(page.getByRole('button', { name: /加练 \d/ })).toHaveCount(0)

    // 打完第一遍：队列里还有追加的复本，不应结束
    await page.waitForTimeout(450)
    await page.keyboard.type('abandon')
    await expect(page.getByRole('button', { name: '练习其他章节' })).toHaveCount(0)

    // 第二遍（追加的复本）打完 → 结果页
    await page.waitForTimeout(350)
    await page.keyboard.type('abandon')
    await expect(page.getByRole('button', { name: '练习其他章节' })).toBeVisible()
  })

  test('Markdown：整单元重建后可以再练一次', async ({ page }) => {
    const SAMPLE = 'She **abandoned** the plan without a word.'

    await page.goto('/markdown')
    await page.locator('textarea').fill(SAMPLE)
    await page.locator('input[placeholder="词单名称（可留空）"]').fill('加练 MD 测试')
    await page.getByRole('button', { name: '导入并保存' }).click()

    const item = page.locator('li').filter({ hasText: '加练 MD 测试' }).first()
    await expect(item).toBeVisible()
    await item.getByRole('button', { name: '开始练习' }).click()
    await expect(page).toHaveURL(/\/$/)

    await page.waitForTimeout(800)
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
    await page.keyboard.press('Enter')

    await page.getByRole('button', { name: '错词加练' }).click()
    await page.keyboard.press('x')
    await expect(page.getByRole('button', { name: '加练 1' })).toBeVisible()
    await page.getByRole('button', { name: '加练 1' }).click()

    await page.waitForTimeout(450)
    await page.keyboard.type('abandoned')
    // 追加的整单元复本还在，未结束
    await expect(page.getByRole('button', { name: '返回 Markdown 页' })).toHaveCount(0)

    await page.waitForTimeout(350)
    await page.keyboard.type('abandoned')
    await expect(page.getByRole('button', { name: '返回 Markdown 页' })).toBeVisible()
  })
})
