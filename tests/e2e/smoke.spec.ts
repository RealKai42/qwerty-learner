import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

const IGNORED_ERRORS = [/dict\.youdao\.com/, /ERR_FAILED/, /Cannot update a component/, /Failed to load resource/]

test.describe('页面冒烟', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  const routes = ['/', '/center', '/markdown', '/gallery', '/analysis', '/error-book']

  for (const route of routes) {
    test(`打开 ${route} 不报错`, async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('console', (message) => {
        if (message.type() !== 'error') return
        const text = message.text()
        if (IGNORED_ERRORS.some((pattern) => pattern.test(text))) return
        errors.push(text)
      })

      await page.goto(route, { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(900)

      const bodyText = await page.locator('body').innerText()
      expect(bodyText.length).toBeGreaterThan(0)
      expect(errors).toEqual([])
    })
  }
})
