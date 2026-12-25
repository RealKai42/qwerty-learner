import { type Page, test as base } from '@playwright/test'
import { readFileSync } from 'node:fs'

const silentAudio = readFileSync('tests/e2e/fixtures/silent.m4a')

/** Opens every page on CET-4 chapter 1 with fixed settings and silent pronunciation. */
export const test = base.extend<{ closeWindows: void }>({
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
      store('dismissStartCardDate', '2020-01-01T00:00:00.000Z')
      store('hasSeenEnhancedPromotion', true)

      const plays: string[] = []
      ;(window as Window & { __pronPlays?: string[] }).__pronPlays = plays
      const originalPlay = HTMLAudioElement.prototype.play
      HTMLAudioElement.prototype.play = function play(this: HTMLAudioElement) {
        const src = this.currentSrc || this.src
        // Safari needs a silent one during a key, so that a sound can play later.
        if (src.includes('dictvoice') && !this.muted) {
          plays.push(new URL(src).searchParams.get('audio') ?? '')
        }
        const pending = originalPlay.call(this)
        pending.catch(() => undefined)
        return pending
      }
    })

    // Prefetch downloads the next word without playing it. Count play() calls.
    await page.route('**/dict.youdao.com/**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'audio/mp4',
        body: silentAudio,
      }),
    )

    await use(page)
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

export { expect, type Page } from '@playwright/test'
