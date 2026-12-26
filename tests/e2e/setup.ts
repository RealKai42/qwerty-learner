import { type BrowserContext, type Page, test as base, expect } from '@playwright/test'
import { watch } from './zz-watch'
import { readFileSync } from 'node:fs'

const silentAudio = readFileSync('tests/e2e/fixtures/silent.m4a')

/** The statistics of the real site. The tests run the production build, so without this they would count as visitors. */
const STATISTICS = /(^|\.)(mixpanel\.com|googletagmanager\.com|google-analytics\.com)$/
const isLocal = ({ protocol, hostname }: URL) => !protocol.startsWith('http') || hostname === '127.0.0.1'

/** Keeps the pages of a context off the internet, and tells `report` what the user would not see but should not happen. */
async function guard(context: BrowserContext, report: (problem: string) => void) {
  context.on('weberror', (webError) => {
    const error = webError.error()
    const text = error.stack || error.message || 'without a message'
    // WebKit says this when the user leaves a page that still loads something: a sound of the keys, or a count for the statistics.
    const left = /^(?:Fetch API|XMLHttpRequest) cannot load (\S+) due to access control checks/.exec(text)
    if (left && (isLocal(new URL(left[1])) || STATISTICS.test(new URL(left[1]).hostname))) return
    report(`An error that nothing caught: ${text}`)
  })
  await context.route(
    (url) => !isLocal(url),
    (route) => {
      const url = new URL(route.request().url())
      // Prefetch downloads the next word without playing it. Count play() calls.
      if (url.hostname === 'dict.youdao.com') return route.fulfill({ status: 200, contentType: 'audio/mp4', body: silentAudio })
      if (!STATISTICS.test(url.hostname)) report(`A request to a site that the tests do not know: ${url.href}`)
      return route.abort()
    },
  )
}

type Fixtures = {
  /** The errors that a test causes on purpose. Any other error on a page fails the test, also if everything looks right. */
  expectedErrors: RegExp[]
  watchPages: void
  closeWindows: void
}

/** Opens every page on CET-4 chapter 1 with fixed settings and silent pronunciation. */
export const test = base.extend<Fixtures>({
  expectedErrors: [[], { option: true }],

  watchPages: [
    async ({ browser, expectedErrors }, use) => {
      const problems: string[] = []
      const watch = (context: BrowserContext) => {
        // A context that is closed right away cannot be guarded any more, and does not need it.
        guard(context, (problem) => problems.push(problem)).catch(() => undefined)
      }
      // This includes the windows that a test opens with `browser.newContext()`.
      browser.on('context', watch)
      await use()
      browser.off('context', watch)
      expect(problems.filter((problem) => !expectedErrors.some((expected) => expected.test(problem)))).toEqual([])
    },
    { auto: true },
  ],

  // Playwright leaves the contexts of `browser.newContext()` open until its browser closes, which is after hundreds of tests.
  // In WebKit each of them takes a few hundred megabytes, and the machine ran out of memory.
  closeWindows: [
    async ({ browser }, use) => {
      await use()
      await Promise.all(browser.contexts().map((context) => context.close()))
    },
    { auto: true },
  ],

  page: async ({ page }, use, testInfo) => {
    const network: string[] = []
    const started = Date.now()
    const note = (text: string) => network.push(`${Date.now() - started} ${text}`)
    page.on('request', (request) => note(`> ${request.url()}`))
    page.on('requestfinished', (request) => note(`< ${request.url()}`))
    page.on('requestfailed', (request) => note(`x ${request.url()} ${request.failure()?.errorText}`))
    page.on('framenavigated', (frame) => note(`navigated ${frame.url()}`))
    page.on('console', (message) => note(`console ${message.type()} ${message.text().slice(0, 300)}`))
    await page.addInitScript(watch)
    await page.addInitScript(() => {
      const store = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value))
      store('currentDict', 'cet4')
      store('currentChapter', 0)
      store('randomConfig', { isOpen: false })
      store('pronunciation', {
        isOpen: true,
        volume: 1,
        type: 'us',
        name: '美音',
        isLoop: false,
        isTransRead: false,
        transVolume: 1,
        rate: 1,
      })
      store('wordDictationConfig', { isOpen: false, type: 'hideAll', openBy: 'auto' })
      store('dismissStartCardDate', '2020-01-01T00:00:00.000Z')
      store('hasSeenEnhancedPromotion', true)

      const plays: string[] = []
      ;(window as Window & { __pronPlays?: string[] }).__pronPlays = plays
      const originalPlay = HTMLAudioElement.prototype.play
      HTMLAudioElement.prototype.play = function play(this: HTMLAudioElement) {
        // The current one is still the one before when the source has just changed.
        const src = this.src || this.currentSrc
        // Safari needs a silent one during a key, so that a sound can play later.
        if (src.includes('dictvoice') && !this.muted) {
          plays.push(new URL(src).searchParams.get('audio') ?? '')
        }
        const pending = originalPlay.call(this)
        pending.catch(() => undefined)
        return pending
      }
    })

    await use(page)

    if (testInfo.status !== testInfo.expectedStatus) {
      const inPage = await Promise.race([
        page.evaluate(async () => {
          const wait = <T>(promise: Promise<T>) =>
            Promise.race([promise, new Promise<string>((resolve) => setTimeout(() => resolve('no answer'), 3000))]).catch(String)
          const read = (name: string) =>
            new Promise<string>((resolve) => {
              const open = indexedDB.open(name)
              open.onerror = () => resolve(`error ${open.error}`)
              open.onblocked = () => resolve('blocked')
              open.onsuccess = () => {
                const names = [...open.result.objectStoreNames]
                const version = open.result.version
                if (!names.length) return resolve(`version ${version} without tables`)
                const count = open.result.transaction(names[0]).objectStore(names[0]).count()
                count.onsuccess = () => resolve(`version ${version} ${names} ${count.result}`)
              }
            })
          return JSON.stringify(
            {
              url: location.href,
              ready: document.readyState,
              now: performance.now(),
              text: document.body.innerText.slice(0, 1500),
              root: document.getElementById('root')?.innerHTML.length,
              fields: [...document.querySelectorAll('input')].map((input) => `${input.getAttribute('aria-label')}=${input.value}`),
              databases: await wait(indexedDB.databases()),
              record: await wait(read('RecordDB')),
              locks: await wait(navigator.locks.query()),
              log: (window as unknown as { __log: string[] }).__log?.slice(-80),
            },
            null,
            1,
          )
        }),
        new Promise<string>((resolve) => setTimeout(() => resolve('the page does not answer'), 15000)),
      ]).catch(String)
      console.log(`PROBE ${testInfo.title}\n${testInfo.error?.message?.slice(0, 300)}\n${network.slice(-120).join('\n')}\n${inPage}\nPROBE END`)
    }
  },
})

export async function readWord(page: Page): Promise<string> {
  return page.evaluate(() => {
    return [...document.querySelectorAll('span.font-mono')]
      .filter((span) => Number.parseFloat(getComputedStyle(span).fontSize) >= 40)
      .map((span) => (span.textContent === '\u2423' ? ' ' : span.textContent ?? ''))
      .join('')
  })
}

/**
 * Closes the dialog that has just opened, like a person who has seen it. It takes Esc a moment after the focus is inside, and a
 * test can be faster than that.
 */
export async function closeNewDialog(page: Page) {
  await expect(page.locator('[role="dialog"] :focus, [role="dialog"]:focus')).toHaveCount(1)
  await page.waitForTimeout(100)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
}

export { expect, type Page } from '@playwright/test'
