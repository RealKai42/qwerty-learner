import { type BrowserContext, type Page, test as base, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

const silentAudio = readFileSync('tests/e2e/fixtures/silent.m4a')

/** The statistics of the real site. The tests run the production build, so without this they would count as visitors. */
const STATISTICS = /(^|\.)(mixpanel\.com|googletagmanager\.com|google-analytics\.com)$/
const isLocal = ({ protocol, hostname }: URL) => !protocol.startsWith('http') || hostname === '127.0.0.1'

/** Keeps the pages of a context off the internet, and tells `report` what the user would not see but should not happen. */
async function guard(context: BrowserContext, report: (problem: string) => void) {
  let lateSizes = 0
  context.on('weberror', (webError) => {
    const error = webError.error()
    const text = error.stack || error.message || 'without a message'
    // WebKit says this when the user leaves a page that still loads something: a sound of the keys, or a count for the statistics.
    const left = /^(?:Fetch API|XMLHttpRequest) cannot load (\S+) due to access control checks/.exec(text)
    if (left && (isLocal(new URL(left[1])) || STATISTICS.test(new URL(left[1]).hostname))) return
    // One size that is told a frame later harms nobody. Sizes that keep changing each other say this in every frame.
    if (text.includes('ResizeObserver loop') && (lateSizes += 1) <= 3) return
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

  page: async ({ page }, use) => {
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
      // New users have it, and then more words follow each chapter. auto-review.spec.ts turns it on.
      store('autoReview', { isOpen: false, isTipDue: false })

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
  },
})

/**
 * A review as the versions before the cards have left it for English words: the list is open, in place of a chapter. Other
 * languages still have it. Opens the page with it.
 */
export async function openOldReview(page: Page, words: { name: string; trans: string[]; dict: string }[], chapter = 0) {
  await page.addInitScript(
    ({ words, chapter }) => {
      if (sessionStorage.getItem('old-review')) return
      sessionStorage.setItem('old-review', 'true')
      const store = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value))
      store('wordBookPractice', {
        words: words.map((word) => ({ ...word, usphone: '', ukphone: '', language: 'en', languageCategory: 'en' })),
        previous: { dictId: 'cet4', chapter, name: `CET-4 第 ${chapter + 1} 章`, progress: null },
      })
      store('currentDict', 'daily-review')
      store('currentChapter', 0)
      const now = new Date()
      const day = Math.floor(now.getTime() / 86_400_000 - now.getTimezoneOffset() / 1440)
      store('dailyReview', { day, words: { en: words.map(({ name }) => name) }, missing: [] })
    },
    { words, chapter },
  )
  await page.goto('/')
}

/** The practice of the mistakes shows the words from now on, for a test that reads there what to type. Usually, they are typed from memory. */
export const showMistakes = (page: Page) =>
  page.addInitScript(() => {
    const config = { isDictation: false, isListening: false, isTransVisible: true }
    if (!localStorage.getItem('mistakesConfig')) localStorage.setItem('mistakesConfig', JSON.stringify(config))
  })

export async function readWord(page: Page): Promise<string> {
  return page.evaluate(() => {
    return [...document.querySelectorAll('span.font-mono')]
      .filter((span) => Number.parseFloat(getComputedStyle(span).fontSize) >= 40)
      .map((span) => (span.textContent === '\u2423' ? ' ' : (span.textContent ?? '')))
      .join('')
  })
}

/** Types a wrong letter, and waits until it is gone. Until then, the word takes no keys, however long a busy computer needs. */
export async function typeMistake(page: Page, letter: string) {
  // The letter is there for only 300 milliseconds, so the page itself has to look out for it.
  const mistake = await page.evaluateHandle(() => {
    const state = { isCleared: false }
    let wasShown = false
    const observer = new MutationObserver(() => {
      const isShown = document.querySelector('[class*="_wrong_"]') !== null
      if (wasShown && !isShown) {
        state.isCleared = true
        observer.disconnect()
      }
      wasShown ||= isShown
    })
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] })
    return state
  })
  await page.keyboard.press(letter)
  await expect.poll(() => mistake.evaluate(({ isCleared }) => isCleared)).toBe(true)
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

/** Every browser of the tests can play it, and it says how long it is. */
export function createSilence(seconds: number): Buffer {
  const rate = 8000
  const size = Math.round(rate * seconds)
  const file = Buffer.alloc(44 + size, 128)
  file.write('RIFF', 0)
  file.writeUInt32LE(36 + size, 4)
  file.write('WAVEfmt ', 8)
  file.writeUInt32LE(16, 16)
  file.writeUInt16LE(1, 20)
  file.writeUInt16LE(1, 22)
  file.writeUInt32LE(rate, 24)
  file.writeUInt32LE(rate, 28)
  file.writeUInt16LE(1, 32)
  file.writeUInt16LE(8, 34)
  file.write('data', 36)
  file.writeUInt32LE(size, 40)
  return file
}
