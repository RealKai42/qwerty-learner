import { expect, test } from './setup'

type Seen = Window & { __seen: string[] }

for (const wait of [0, 5, 20, 50, 200]) {
  test(`list keys after ${wait}`, async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('currentDict', '"cet6"')
      const seen: string[] = ((window as unknown as Seen).__seen = [])
      const name = (e: unknown) => (e instanceof Element ? `${e.tagName}${e.getAttribute('aria-current') ? '*' : ''}` : 'none')
      const log = (text: string) => seen.push(`${performance.now().toFixed(0)} ${text}`)
      for (const type of ['focusin', 'focusout', 'keydown'])
        window.addEventListener(type, (e) => log(`${type} ${name(e.target)} active=${name(document.activeElement)}`), true)
      document.addEventListener('scroll', (e) => log(`scroll ${(e.target as Element).scrollTop}`), true)
      let rows = 0
      new MutationObserver(() => {
        const now = document.querySelectorAll('[role=dialog] li').length
        if (now !== rows) log(`rows ${(rows = now)} active=${name(document.activeElement)}`)
      }).observe(document, { subtree: true, childList: true })
      const own = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop')!
      Object.defineProperty(Element.prototype, 'scrollTop', {
        ...own,
        set(value) {
          log(`set scrollTop ${own.get!.call(this)} to ${value} active=${name(document.activeElement)}`)
          own.set!.call(this, value)
        },
      })
    })
    let load = (): void => undefined
    const isLoaded = new Promise<void>((resolve) => (load = resolve))
    await page.route('**/dicts/CET6_T.json', async (route) => {
      await isLoaded
      await route.continue()
    })
    await page.goto('/')
    await page.getByRole('button', { name: '单词列表' }).click()
    const row = page.getByRole('dialog').getByRole('listitem').first()
    await expect(page.getByRole('dialog').getByText('单词还在加载')).toBeVisible()
    await page.waitForTimeout(400)
    load()
    await expect(row).toBeVisible()
    const readTop = () => row.evaluate((element) => element.getBoundingClientRect().top)
    const top = await readTop()
    if (wait) await page.waitForTimeout(wait)
    const tryKey = async () => {
      await page.keyboard.press('PageDown')
      for (let i = 0; i < 20; i++) {
        if ((await readTop()) < top - 100) return true
        await page.waitForTimeout(100)
      }
      return false
    }
    if (await tryKey()) return
    const isSecond = await tryKey()
    const seen = await page.evaluate(() => (window as unknown as Seen).__seen)
    console.log(`LOST wait=${wait} second=${isSecond} | ${seen.slice(-16).join(' ; ')}`)
    expect(isSecond).toBe(true)
  })
}
