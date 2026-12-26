import { type Page, test } from './setup'

/** Every event and every change by a script of the fields, to see what happens when a correction is lost. */
const watch = () => {
  const log: string[] = []
  ;(window as unknown as { __log: string[] }).__log = log
  const nameOf = (node: EventTarget | null) =>
    node instanceof HTMLElement ? node.getAttribute('aria-label') || node.textContent?.slice(0, 12) || node.tagName : String(node && 'other')
  const add = (text: string) => log.push(`${performance.now().toFixed(1)} ${text}`)
  for (const type of ['focusin', 'focusout', 'beforeinput', 'input', 'keydown', 'click', 'select', 'blur', 'focus']) {
    window.addEventListener(
      type,
      (event) => {
        const { target } = event
        const more = event instanceof InputEvent ? ` ${event.inputType}=${event.data}` : ''
        add(`${type} ${nameOf(target)}${more} value=${(target as HTMLInputElement | null)?.value} active=${nameOf(document.activeElement)}`)
      },
      true,
    )
  }
  const own = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')
  if (!own?.set || !own.get) return
  const { get, set } = own
  Object.defineProperty(HTMLInputElement.prototype, 'value', {
    ...own,
    get,
    set(this: HTMLInputElement, value: string) {
      if (get.call(this) !== value) add(`set ${nameOf(this)} ${get.call(this)} -> ${value}`)
      set.call(this, value)
    },
  })
  new MutationObserver((changes) => {
    for (const { type, addedNodes, removedNodes, target } of changes)
      if (type === 'childList' && [...addedNodes, ...removedNodes].some((node) => node instanceof HTMLElement && node.querySelector('input')))
        add(`nodes +${addedNodes.length} -${removedNodes.length} in ${nameOf(target)}`)
  }).observe(document, { childList: true, subtree: true })
}

const meaning = (page: Page, word: string) => page.getByRole('textbox', { name: `${word} 的释义`, exact: true })

for (const way of ['fill', 'type'] as const) {
  test(`a correction is kept: ${way}`, async ({ page }) => {
    test.setTimeout(600_000)
    await page.addInitScript(watch)
    let lost = 0
    const rounds = Number(process.env.ROUNDS ?? 150)
    for (let i = 0; i < rounds; i++) {
      await page.goto('/import-dict')
      await page.getByRole('textbox', { name: '单词表' }).fill('abandon 放弃\nability 能力\nlarge 大\nhuge "')
      await page.getByRole('button', { name: '下一步' }).click()
      const field = meaning(page, 'large')
      await field.waitFor()
      const isFiltered = i % 3 === 0
      if (isFiltered) await page.getByRole('button', { name: /^全部/ }).click()
      await page.waitForTimeout([0, 0, 5, 15, 30, 60, 120][i % 7])
      if (way === 'fill') await field.fill('改过的')
      else {
        await field.click({ clickCount: 3 })
        await page.keyboard.type('gai')
      }
      const wanted = way === 'fill' ? '改过的' : 'gai'
      await page.waitForTimeout(50)
      let value = await field.inputValue()
      if (value !== wanted) {
        await page.waitForTimeout(2000)
        value = await field.inputValue()
      }
      if (value !== wanted) {
        lost++
        const log = await page.evaluate(() => (window as unknown as { __log: string[] }).__log)
        const state = await page.evaluate(() => `${document.hasFocus()} ${document.visibilityState} ${performance.now()}`)
        console.log(`LOST ${way} round=${i} value=${value} state=${state}\n${log.slice(-60).join('\n')}\nEND`)
      }
    }
    console.log(`DONE ${way} rounds=${rounds} lost=${lost}`)
  })
}
