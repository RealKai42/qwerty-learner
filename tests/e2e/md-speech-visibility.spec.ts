import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

const activeWord = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const el = document.querySelector('.markdown-body [class*="bg-indigo-100"]')
    return el ? (el.textContent || '').trim() : ''
  })

test.describe('MD 朗读切页保护', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('朗读期间切到查词标签页后返回不会卡在等待状态', async ({ page }) => {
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
            // 模拟后台标签页：不触发 onend，等待保护不能被它卡住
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
    await page.locator('input[placeholder="词单名称（可留空）"]').fill('朗读切页测试')
    await page.getByRole('button', { name: '导入并保存' }).click()
    await page.locator('li').filter({ hasText: '朗读切页测试' }).first().getByRole('button', { name: '开始练习' }).click()
    await page.waitForTimeout(900)
    const close = page.getByLabel('关闭提示')
    if (await close.count()) await close.click()
    await page.waitForTimeout(300)
    await page.keyboard.press('a')
    await page.keyboard.type('quick', { delay: 30 })
    await page.waitForTimeout(400)

    // 模拟打开查词标签页：页面隐藏
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })

    // 页面隐藏时应结束等待，回到页面时已经是下一个词，而不是卡在 quick
    await expect.poll(() => activeWord(page), { timeout: 3000 }).toBe('fox')
  })
})
