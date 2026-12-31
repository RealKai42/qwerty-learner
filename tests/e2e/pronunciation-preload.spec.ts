import { type Page, expect, readWord, showMistakes, test, typeMistake } from './setup'

/** Outlasts a test. Howler rewinds a sound when it ends, and WebKit may then ask for the file again. */
function createSilence(seconds: number): Buffer {
  const sampleRate = 8000
  const samples = Buffer.alloc(sampleRate * seconds, 128)
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + samples.length, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(sampleRate, 24)
  header.writeUInt32LE(sampleRate, 28)
  header.writeUInt16LE(1, 32)
  header.writeUInt16LE(8, 34)
  header.write('data', 36)
  header.writeUInt32LE(samples.length, 40)
  return Buffer.concat([header, samples])
}

const silentAudio = createSilence(20)

/** Answers like Youdao: after a while, without a CORS header, and with nothing that a browser may cache. Returns the words asked for, in order. */
async function recordRequests(
  page: Page,
  isRejected: (attempt: number, word: string) => boolean = () => false,
  body = silentAudio,
): Promise<string[]> {
  const requests: string[] = []
  await page.route('**/dict.youdao.com/**', async (route) => {
    const word = new URL(route.request().url()).searchParams.get('audio') ?? ''
    requests.push(word)
    const isFailure = isRejected(count(requests, word), word)
    await new Promise((resolve) => setTimeout(resolve, 400))
    if (isFailure) return route.fulfill({ status: 500 })
    return route.fulfill({ status: 200, contentType: 'audio/wav', headers: { 'cache-control': 'no-store' }, body })
  })
  return requests
}

const playedWords = (page: Page) => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays ?? [])

const count = (requests: string[], word: string) => requests.filter((other) => other === word).length

async function start(page: Page) {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
}

test('the next word plays the sound that was loaded ahead, without a second request', async ({ page }) => {
  const requests = await recordRequests(page)
  await start(page)
  await expect.poll(() => count(requests, 'explosive')).toBe(1)
  await expect.poll(() => playedWords(page)).toEqual(['cancel'])

  await page.keyboard.type('cancel', { delay: 30 })
  await expect.poll(() => readWord(page)).toBe('explosive')
  await expect.poll(() => playedWords(page)).toEqual(['cancel', 'explosive'])
  // The word after it is loaded ahead in turn.
  await expect.poll(() => count(requests, 'numerous')).toBe(1)
  await page.waitForTimeout(500)
  expect(count(requests, 'explosive')).toBe(1)
})

test('a sound whose length the browser does not know yet is read, and read again when words are repeated', async ({ page }) => {
  await recordRequests(page, undefined, createSilence(1))
  await page.addInitScript(() => {
    const config = JSON.parse(localStorage.getItem('pronunciation') ?? '{}')
    localStorage.setItem('pronunciation', JSON.stringify({ ...config, isLoop: true }))
    // As in WebKit, for a file that does not say how long it is.
    const { get } = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'duration') as { get: () => number }
    Object.defineProperty(HTMLMediaElement.prototype, 'duration', {
      get(this: HTMLMediaElement) {
        return this.currentTime > 0 ? get.call(this) : 0
      },
    })
  })
  await start(page)
  await expect.poll(async () => count(await playedWords(page), 'cancel')).toBeGreaterThan(1)
  await page.keyboard.type('cancel', { delay: 30 })
  await expect.poll(() => readWord(page)).toBe('explosive')
  await expect.poll(async () => count(await playedWords(page), 'explosive')).toBeGreaterThan(1)
})

test('the word list does not take the sound that was loaded ahead', async ({ page }) => {
  const requests = await recordRequests(page)
  await start(page)
  await expect.poll(() => count(requests, 'explosive')).toBe(1)
  await page.getByRole('button', { name: '单词列表' }).click()
  await expect(page.getByRole('button', { name: '关闭单词列表' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: '关闭单词列表' })).toBeHidden()
  await page.waitForTimeout(500)
  const before = count(requests, 'explosive')

  if (await page.getByText('按任意键').isVisible()) await page.keyboard.press('Enter')
  await page.keyboard.type('cancel', { delay: 30 })
  await expect.poll(() => readWord(page)).toBe('explosive')
  await expect.poll(async () => (await playedWords(page)).at(-1)).toBe('explosive')
  await page.waitForTimeout(500)
  expect(count(requests, 'explosive')).toBe(before)
})

test('a word whose sound could not be loaded ahead loads it again', async ({ page }) => {
  const requests = await recordRequests(page, (attempt, word) => word === 'explosive' && attempt === 1)
  await start(page)
  await expect.poll(() => count(requests, 'explosive')).toBe(1)
  await page.waitForTimeout(800)
  await page.keyboard.type('cancel', { delay: 30 })
  await expect.poll(async () => (await playedWords(page)).at(-1)).toBe('explosive')
  await expect(page.getByRole('button', { name: '播放发音' })).not.toHaveAttribute('aria-description', /.+/)
  expect(count(requests, 'explosive')).toBe(2)
})

test('a word whose sound could not be loaded is heard when the user asks for it again', async ({ page }) => {
  const isBroken = { current: true }
  const requests = await recordRequests(page, () => isBroken.current)
  await page.addInitScript(() => {
    const sounds: HTMLAudioElement[] = []
    Object.assign(window, { __sounds: sounds })
    const { play } = HTMLAudioElement.prototype
    HTMLAudioElement.prototype.play = function (this: HTMLAudioElement) {
      if (this.src.includes('audio=cancel')) sounds.push(this)
      return play.call(this)
    }
  })
  await start(page)
  const speaker = page.getByRole('button', { name: '播放发音' }).first()
  await expect.poll(() => count(requests, 'cancel')).toBeGreaterThan(0)
  await page.waitForTimeout(800)
  isBroken.current = false
  await speaker.click()
  const isHeard = () =>
    page.evaluate(() => {
      const { __sounds = [] } = window as Window & { __sounds?: HTMLAudioElement[] }
      // The player of the failed download never has data. An error says nothing: without an audio device, Firefox reports one for every sound.
      return __sounds.some(({ paused, readyState }) => !paused && readyState >= HTMLMediaElement.HAVE_CURRENT_DATA)
    })
  await expect.poll(isHeard).toBe(true)
})

test('nothing is loaded ahead while pronunciation is off', async ({ page }) => {
  const requests = await recordRequests(page)
  await page.addInitScript(() => {
    const config = JSON.parse(localStorage.getItem('pronunciation') ?? '{}')
    localStorage.setItem('pronunciation', JSON.stringify({ ...config, isOpen: false }))
  })
  await start(page)
  await page.waitForTimeout(500)
  expect(requests).toEqual([])
})

test('a pause keeps the sound that was loaded ahead', async ({ page }) => {
  const requests = await recordRequests(page)
  await start(page)
  await expect.poll(() => count(requests, 'explosive')).toBe(1)
  await page.getByRole('button', { name: '暂停', exact: true }).click()
  await expect(page.getByText('按任意键')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键')).toBeHidden()
  await page.keyboard.type('cancel', { delay: 30 })
  await expect.poll(async () => (await playedWords(page)).at(-1)).toBe('explosive')
  expect(count(requests, 'explosive')).toBe(1)
})

test('a switch never plays the sound that was loaded ahead for another word', async ({ page }) => {
  await showMistakes(page)
  const requests = await recordRequests(page)
  await start(page)
  const shown = ['cancel']

  /** Practices two words, and leaves while the sound of a third one is loaded ahead. */
  const typeTwoWords = async () => {
    for (let i = 0; i < 2; i += 1) {
      const word = await readWord(page)
      if (shown.at(-1) !== word) shown.push(word)
      await expect.poll(() => playedWords(page)).toEqual(shown)
      await page.keyboard.type(word, { delay: 30 })
      await expect.poll(() => readWord(page)).not.toBe(word)
    }
    shown.push(await readWord(page))
    await expect.poll(() => playedWords(page)).toEqual(shown)
    // The third word is on screen, and the one after it is loaded ahead.
    await expect.poll(() => new Set(requests).size).toBeGreaterThan(new Set(shown).size)
    await page.waitForTimeout(500)
    expect(await playedWords(page)).toEqual(shown)
  }
  const begin = async () => {
    await expect.poll(() => readWord(page)).not.toBe('')
    if (await page.getByText('按任意键').isVisible()) await page.keyboard.press('Enter')
    await expect(page.getByText('按任意键')).toBeHidden()
  }

  // A mistake in the first word, for the error book.
  await typeMistake(page, '0')
  await typeTwoWords()

  await page.getByRole('button', { name: '第 1 章' }).click()
  await page.getByRole('option', { name: '第 5 章' }).click()
  await expect.poll(() => readWord(page)).not.toBe(shown.at(-1))
  // The practice goes on by itself after a chapter is chosen.
  await expect(page.getByText('按任意键')).toBeHidden()
  await typeTwoWords()

  await page.locator('header a[href$="/gallery"]').click()
  await page.getByRole('button', { name: /^CET-6 六级/ }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^第 4 章/ })
    .click()
  await expect(page.getByRole('link', { name: 'CET-6' })).toBeVisible()
  await begin()
  await typeTwoWords()

  await page.getByRole('link', { name: '查看错题本' }).click()
  await page.getByRole('button', { name: '开始练习' }).click()
  await expect(page.getByRole('link', { name: '错题本', exact: true })).toBeVisible()
  await expect.poll(() => readWord(page)).toBe('cancel')
  await begin()
  shown.push('cancel')
  await expect.poll(() => playedWords(page)).toEqual(shown)
  await page.waitForTimeout(500)
  expect(await playedWords(page)).toEqual(shown)
})

test('a sound that is complete only after it began to play opens no second player', async ({ page }) => {
  await recordRequests(page)
  // Safari can play a sound some time before it says that all of it is there.
  await page.addInitScript(() => {
    const state = { isHeld: false, release: undefined as (() => void) | undefined }
    ;(window as Window & { __late?: typeof state }).__late = state
    window.addEventListener('keydown', () => (state.isHeld = true), { once: true, capture: true })
    const { load } = HTMLMediaElement.prototype
    const seen = new WeakSet<HTMLMediaElement>()
    HTMLMediaElement.prototype.load = function (this: HTMLMediaElement) {
      if (!seen.has(this)) {
        seen.add(this)
        this.addEventListener('canplaythrough', (event) => {
          if (!event.isTrusted || !state.isHeld || state.release || !this.src.includes('audio=cancel')) return
          event.stopImmediatePropagation()
          state.release = () => this.dispatchEvent(new Event('canplaythrough'))
        })
      }
      load.call(this)
    }
  })
  const isLate = () => page.evaluate(() => (window as Window & { __late?: { release?: () => void } }).__late?.release !== undefined)

  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await expect(page.getByText('按任意键')).toBeVisible()
  await page.waitForTimeout(1000)
  await page.keyboard.press('Enter')
  await expect.poll(isLate).toBe(true)
  // The word is read again after a mistake, and that is its first time here.
  await typeMistake(page, '0')
  await expect.poll(() => playedWords(page)).toEqual(['cancel'])
  await page.evaluate(() => (window as Window & { __late?: { release?: () => void } }).__late?.release?.())
  await page.keyboard.type('cancel', { delay: 30 })
  await expect.poll(() => readWord(page)).toBe('explosive')
  await expect.poll(() => playedWords(page)).toEqual(['cancel', 'explosive'])
  await page.waitForTimeout(1500)
  expect(await playedWords(page)).toEqual(['cancel', 'explosive'])
})

test('a word is read although the browser has not answered for the one before', async ({ page }) => {
  await recordRequests(page)
  await page.addInitScript(() => {
    const { play } = HTMLAudioElement.prototype
    HTMLAudioElement.prototype.play = function (this: HTMLAudioElement) {
      const answer = play.call(this)
      return this.src.includes('audio=cancel') ? new Promise<void>(() => undefined) : answer
    }
  })
  await start(page)
  await expect.poll(() => playedWords(page)).toEqual(['cancel'])
  await page.keyboard.type('cancel', { delay: 30 })
  await expect.poll(() => playedWords(page)).toEqual(['cancel', 'explosive'])
})
