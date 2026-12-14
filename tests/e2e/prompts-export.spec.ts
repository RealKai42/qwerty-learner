import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('提示词库与列表导出', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('常用提示词：可查看并复制', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __copied: string }
      w.__copied = ''
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (text: string) => {
            w.__copied = text
          },
        },
        configurable: true,
      })
    })

    await page.goto('/center')
    await page.getByRole('button', { name: '常用提示词' }).click()
    await expect(page.getByText('Markdown 单元契约 · 两轮生成')).toBeVisible()
    await expect(page.getByText('单词表 → Markdown 单元练习')).toBeVisible()
    await expect(page.getByText('无例句单词 → 例句 + 译文')).toBeVisible()
    await expect(page.getByText('通配词组识别 → 通配版本 + 例句（两轮）')).toBeVisible()

    await page.getByRole('button', { name: '复制', exact: true }).first().click()
    await expect(page.getByRole('button', { name: '已复制', exact: true }).first()).toBeVisible()

    const copied = await page.evaluate(() => (window as unknown as { __copied: string }).__copied)
    expect(copied).toContain('---')
    expect(copied).toContain('【')
  })

  test('列表导出：Markdown 文件包含练习单元', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '长文本练习', exact: true }).click()
    await page.getByRole('button', { name: '新建「错题本」' }).click()
    await page.getByPlaceholder('粘贴要练习的英文长文本…').fill('Alpha beta. Gamma delta.')
    await page.getByRole('button', { name: '开始练习' }).click()
    await expect(page.getByText('第 1 / 2 句')).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(page.getByText(/已记入「错题本」/)).toBeVisible()
    await page.getByRole('button', { name: '换一篇' }).click()

    await page.getByRole('button', { name: '列表管理' }).click()
    await page.getByRole('button', { name: '导出列表' }).click()
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Markdown 练习' }).click()])

    expect(download.suggestedFilename()).toMatch(/\.md$/)

    const path = await download.path()
    expect(path).toBeTruthy()
    const content = readFileSync(path as string, 'utf8')
    expect(content).toContain('**Alpha**')
  })
  test('列表导出：无例句单词', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '列表管理' }).click()

    await page.getByRole('button', { name: '导入 CSV' }).click()
    await page.getByPlaceholder('列表名称（默认 CSV 导入）').fill('无例句测试')
    await page.locator('textarea').fill('abandon,放弃\napple,苹果')
    await page.getByRole('button', { name: '导入', exact: true }).click()

    await page.getByRole('button', { name: '导出列表' }).click()
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /无例句单词/ }).click()])

    expect(download.suggestedFilename()).toContain('无例句')
    expect(download.suggestedFilename()).toMatch(/\.txt$/)

    const path = await download.path()
    expect(path).toBeTruthy()
    const lines = readFileSync(path as string, 'utf8')
      .trim()
      .split('\n')
      .sort()
    expect(lines).toEqual(['abandon', 'apple'])
  })
  test('复制失败时提示并选中文本，允许手动复制', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async () => {
            throw new Error('clipboard denied')
          },
        },
        configurable: true,
      })
      Object.defineProperty(document, 'execCommand', { value: () => false, configurable: true })
    })

    await page.goto('/center')
    await page.getByRole('button', { name: '常用提示词' }).click()
    await page.getByRole('button', { name: '复制', exact: true }).first().click()

    await expect(page.getByText(/复制失败/).first()).toBeVisible()
    const selected = await page.evaluate(() => window.getSelection()?.toString() ?? '')
    expect(selected).toContain('你是 Qwerty Learner')
  })
})
