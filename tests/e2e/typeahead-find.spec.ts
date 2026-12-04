import { test, expect } from '@playwright/test'

// 回归 #1118 / #754：Firefox 把可打印字符里的单引号当作「只查找链接」的快捷键、
// 斜杠当作「查找文本」的快捷键。练习页在 window 上全局接管按键，
// 消费掉的字符必须 preventDefault，否则浏览器默认行为仍然生效（打开查找栏并刷新页面）。
test.describe('typing swallows the browser typeahead find keys', () => {
  test('pressing quote and slash is consumed by the practice page', async ({ page }) => {
    await page.goto('/')
    await page.waitForTimeout(1500)

    // 练习进行中 KeyEventHandler 才会挂上 window 上的监听（state.isTyping）
    await page.keyboard.press('Enter')
    await page.waitForTimeout(1200)

    for (const key of ["'", '/']) {
      const prevented = await page.evaluate((k) => {
        const evt = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })
        window.dispatchEvent(evt)
        return evt.defaultPrevented
      }, key)
      expect(prevented, 'keydown ' + JSON.stringify(key) + ' 必须被拦截，否则 Firefox 会打开查找栏').toBe(true)
    }
  })
})
