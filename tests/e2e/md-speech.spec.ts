import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

const importAndStart = async (page: Page, text: string, listName: string) => {
  await page.goto('/markdown')
  await page.locator('textarea').fill(text)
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

test.describe('MD 朗读与翻译开关', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('最后一行 // 受 Ctrl+Shift+V 控制显示/隐藏', async ({ page }) => {
    await importAndStart(page, 'The **quick** brown fox jumps.\n// 敏捷的棕色狐狸跳过了那只懒狗。', '翻译开关测试')

    await expect(page.getByText('敏捷的棕色狐狸跳过了那只懒狗。')).toBeVisible()
    await expect(page.getByRole('button', { name: '朗读设置' })).toBeVisible()

    await page.keyboard.press('Control+Shift+V')
    await expect(page.getByText('敏捷的棕色狐狸跳过了那只懒狗。')).toHaveCount(0)
    await expect(page.getByText(/brown fox jumps/)).toBeVisible()

    await page.keyboard.press('Control+Shift+V')
    await expect(page.getByText('敏捷的棕色狐狸跳过了那只懒狗。')).toBeVisible()
  })

  test('切词后自动朗读目标句（不含翻译）', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __spoken: string[]; SpeechSynthesisUtterance: unknown; speechSynthesis: unknown }
      w.__spoken = []

      class FakeUtterance {
        text: string
        lang = ''
        rate = 1
        volume = 1
        voice: { voiceURI: string; name: string; lang: string } | null = null
        onend: (() => void) | null = null
        onerror: (() => void) | null = null

        constructor(text: string) {
          this.text = text
        }
      }

      w.SpeechSynthesisUtterance = FakeUtterance
      // speechSynthesis 在 window 上是只读 getter，必须用 defineProperty 覆盖
      const stub = {
        speak(utterance: FakeUtterance) {
          w.__spoken.push(utterance.text)
          setTimeout(() => utterance.onend?.(), 20)
        },
        cancel() {
          // noop
        },
        getVoices() {
          return []
        },
        speaking: false,
        pending: false,
        addEventListener() {
          // noop
        },
        removeEventListener() {
          // noop
        },
      }
      Object.defineProperty(window, 'speechSynthesis', { value: stub, configurable: true })
    })

    await importAndStart(page, 'The **quick** brown fox jumps.\n// 敏捷的棕色狐狸跳过了那只懒狗。', '自动朗读测试')

    await page.waitForFunction(() => (window as unknown as { __spoken?: string[] }).__spoken?.length, { timeout: 8000 })

    const spoken = await page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)
    const joined = spoken.join(' ')
    expect(joined).toContain('The quick brown fox jumps.')
    expect(joined).not.toContain('敏捷')
  })
})
