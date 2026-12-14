import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

const startTipaPractice = async (page: import('@playwright/test').Page, source: string, name: string) => {
  await page.goto('/markdown', { waitUntil: 'domcontentloaded' })
  await page.locator('textarea').fill(source)
  await page.locator('input[placeholder="词单名称（可留空）"]').fill(name)
  await page.getByRole('button', { name: '导入并保存' }).click()

  const item = page.locator('li').filter({ hasText: name }).first()
  await expect(item).toBeVisible()
  await item.getByRole('button', { name: '开始练习' }).click()
  await expect(page).toHaveURL(/\/$/)

  await page.waitForTimeout(900)
  if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
  await page.keyboard.press('Enter')
}

test.describe('TIPA 练习', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('@tipa 代码块渲染 Unicode，短输入可完成练习', async ({ page }) => {
    const source = ['```@tipa', '\\:t', '\\*j', '```', '// 卷舌清塞音、硬腭浊塞音'].join('\n')
    await startTipaPractice(page, source, 'TIPA 测试')

    await expect(page.getByRole('button', { name: '全量重练' })).toBeVisible()
    const block = page.locator('[data-testid="code-block"]').first()
    await expect(block.getByText('TIPA')).toBeVisible()
    await expect(block.getByRole('button', { name: '复制 TIPA 源' })).toBeVisible()
    await expect(page.getByText('ʈ').first()).toBeVisible()
    await expect(page.getByText('ɟ').first()).toBeVisible()

    // 大小写敏感、允许反斜杠与冒号：\:t 三个字符全部正确
    await page.keyboard.type('\\:t', { delay: 30 })
    await expect(page.getByText('输入数').first().locator('xpath=preceding-sibling::*[1]')).toHaveText('3')
    await expect(page.getByText('正确数').first().locator('xpath=preceding-sibling::*[1]')).toHaveText('3')
  })

  test('单字母短输入也标记为 TIPA，大小写敏感', async ({ page }) => {
    const source = ['```@tipa', 'N', '```', '// 软腭鼻音'].join('\n')
    await startTipaPractice(page, source, 'TIPA 单字母')

    await expect(page.getByText('ŋ').first()).toBeVisible()

    // N 与 n 是不同音标：输入小写 n 应判错
    await page.keyboard.type('n')
    await expect(page.getByText('输入数').first().locator('xpath=preceding-sibling::*[1]')).toHaveText('1')
    await expect(page.getByText('正确数').first().locator('xpath=preceding-sibling::*[1]')).toHaveText('0')
  })
})
