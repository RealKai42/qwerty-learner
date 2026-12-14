import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

const activeWord = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const el = document.querySelector('.markdown-body [class*="bg-indigo-100"]')
    return el ? (el.textContent || '').trim() : ''
  })

test.describe('MD 等待时空格跳过', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('等待朗读时按空格立即进入下一个词', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { SpeechSynthesisUtterance: unknown; speechSynthesis: unknown }
      class FakeUtterance {
        text: string
        lang = ''
        rate = 1
        volume = 1
        voice: unknown = null
        onend: (() => void) | null = null
        onerror: (() => void) | null = null
        constructor(text: string) {
          this.text = text
        }
      }
      w.SpeechSynthesisUtterance = FakeUtterance
      Object.defineProperty(window, 'speechSynthesis', {
        value: {
          speak() {
            // 永不结束：模拟用户不想再等例句
          },
          cancel() {},
          getVoices() {
            return []
          },
          speaking: true,
          pending: false,
          addEventListener() {},
          removeEventListener() {},
        },
        configurable: true,
      })
    })

    await page.goto('/markdown', { waitUntil: 'domcontentloaded' })
    await page.locator('textarea').fill('The **quick** **fox** jumps.')
    await page.locator('input[placeholder="词单名称（可留空）"]').fill('空格跳过测试')
    await page.getByRole('button', { name: '导入并保存' }).click()
    await page.locator('li').filter({ hasText: '空格跳过测试' }).first().getByRole('button', { name: '开始练习' }).click()
    await page.waitForTimeout(900)
    const close = page.getByLabel('关闭提示')
    if (await close.count()) await close.click()
    await page.waitForTimeout(300)
    await page.keyboard.press('a')
    await page.keyboard.type('quick', { delay: 30 })
    await page.waitForTimeout(400)
    await page.keyboard.press('Space')

    await expect.poll(() => activeWord(page), { timeout: 3000 }).toBe('fox')
  })
})
