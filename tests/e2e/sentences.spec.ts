import type { BackupFile } from './backup-helpers'
import { DAY, chooseBackup, merge, openData, openDevice, saveBackup, undoButton } from './backup-helpers'
import type { Locator, Page } from './setup'
import { expect, test } from './setup'
import { readFileSync } from 'node:fs'

const library: Record<string, { en: string }> = JSON.parse(readFileSync('examples/en.json', 'utf-8'))
const words: string[] = JSON.parse(readFileSync('public/dicts/CET4_T.json', 'utf-8')).map(({ name }: { name: string }) => name)
/** The sentences of CET-4 in order. */
const SENTENCES = words.filter((word) => library[word]).map((word) => library[word].en)
const FIRST = SENTENCES[0]
const UNREADABLE = '暂时无法朗读这一句'

const current = (page: Page) => page.locator('[data-testid="sentence"][aria-current]')
const right = (page: Page) => current(page).locator('[data-state="right"]')
const wrong = (page: Page) => current(page).locator('[data-state="wrong"]')
const dots = (page: Page, state: string) => page.locator(`[data-testid="dot"][data-state="${state}"]`)
const accuracy = (page: Page) => page.getByTestId('totals').getByText('%')

/** The sentence on show, although each of its letters is an element. */
const readSentence = async (page: Page) => (await current(page).locator('p[lang="en"]').textContent())?.trim()

async function open(page: Page, config?: Record<string, unknown>) {
  if (config) await page.addInitScript((config) => localStorage.setItem('sentenceConfig', JSON.stringify(config)), config)
  await page.goto('/sentences')
  await expect(current(page)).toBeVisible()
}

type FakeVoice = { name: string; lang?: string; isOnline?: boolean; error?: string; isSilent?: boolean; endsAtOnce?: boolean }
type Spoken = { text: string; voice?: string }
const SAMANTHA: FakeVoice = { name: 'Samantha' }
const CHINESE_VOICE: FakeVoice = { name: 'Tingting', lang: 'zh-CN' }

/** The voices of the system, which a test browser does not have. A voice can fail with an error, or never start. */
const useVoices = (page: Page, voices: FakeVoice[] = [SAMANTHA]) =>
  page.addInitScript((voices) => {
    const spoken: Spoken[] = []
    Object.assign(window, { __spoken: spoken })
    const list = voices.map(({ name, lang = 'en-US', isOnline }) => ({ name, lang, voiceURI: name, localService: !isOnline }))
    // Not on the object itself, which WebKit can make anew, and without them.
    const synth: SpeechSynthesis = Object.getPrototypeOf(window.speechSynthesis)
    synth.getVoices = () => list as SpeechSynthesisVoice[]
    Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', { writable: true, value: null })
    synth.speak = (utterance) => {
      const voice = voices.find(({ name }) => name === utterance.voice?.name)
      spoken.push({ text: utterance.text, voice: voice?.name })
      if (voice?.isSilent) return
      setTimeout(() => {
        if (voice?.error) utterance.onerror?.({ error: voice.error } as SpeechSynthesisErrorEvent)
        else if (voice?.endsAtOnce) utterance.onend?.({} as SpeechSynthesisEvent)
        else utterance.onstart?.({} as SpeechSynthesisEvent)
      }, 20)
    }
  }, voices)
const readSpoken = (page: Page) => page.evaluate(() => (window as Window & { __spoken?: Spoken[] }).__spoken ?? [])
const readSpokenTexts = async (page: Page) => (await readSpoken(page)).map(({ text }) => text)

/** Youdao does not have these words, or cannot be reached at all. */
const loseWords = (page: Page, isMissing: (word: string) => boolean = () => true) =>
  page.route('**/dict.youdao.com/**', (route) => {
    const word = new URL(route.request().url()).searchParams.get('audio') ?? ''
    return isMissing(word) ? route.fulfill({ status: 500, body: '{}' }) : route.fallback()
  })
/** The words that were played. */
const readPlayedWords = (page: Page) => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays ?? [])
const toWords = (sentence: string) =>
  sentence
    .toLowerCase()
    .replace(/[.,!?]/g, '')
    .split(' ')
    .map((word) => (word === 'i' ? 'I' : word))

const type = (page: Page, text: string, delay = 0) => page.keyboard.type(text, { delay })

type Saved = {
  id: string
  word: string
  dict: string
  mode: string
  timeStamp: number
  time: number
  correctCount: number
  wrongCount: number
  mistakes: { word: string; count: number; isPeeked?: boolean }[]
  keys?: { word: string; timing: number[]; mistakes?: Record<number, string[]>; isHidden?: true }[]
  isSkipped?: boolean
}

const readRecords = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Saved[]>((resolve, reject) => {
        const open = indexedDB.open('SentenceDB')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const database = open.result
          const request = database.transaction('records').objectStore('records').getAll()
          request.onsuccess = () => {
            database.close()
            resolve(request.result)
          }
          request.onerror = () => reject(request.error)
        }
      }),
  )

/** Moves all records into the past, and opens the page as on the first visit of a new day. */
async function goToNextDay(page: Page, days = 1) {
  await page.evaluate(
    (seconds) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('SentenceDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('records', 'readwrite')
          const store = transaction.objectStore('records')
          store.getAll().onsuccess = (event) =>
            (event.target as IDBRequest<Saved[]>).result.forEach((record) =>
              store.put({ ...record, timeStamp: record.timeStamp - seconds }),
            )
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
        localStorage.removeItem('sentenceSessions')
      }),
    days * DAY,
  )
  await page.reload()
  await expect(current(page)).toBeVisible()
}

/** One that was typed three days ago. */
const sentence = (id: string, more: Record<string, unknown> = {}) => ({
  id,
  word: 'cancel',
  dict: 'cet4',
  mode: 'cloze',
  timeStamp: Math.floor(Date.now() / 1000) - 3 * DAY,
  time: 9000,
  correctCount: 60,
  wrongCount: 0,
  mistakes: [],
  ...more,
})

/** Adds records, as if the user had practiced for longer. */
async function addRecords(page: Page, records: ReturnType<typeof sentence>[]) {
  await page.evaluate(
    (records) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('SentenceDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('records', 'readwrite')
          records.forEach((record) => transaction.objectStore('records').put(record))
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
    records,
  )
}

const RIGHT = { light: 'rgb(21, 128, 61)', dark: 'rgb(74, 222, 128)' }
/** The colors of the first letters of the words of a sentence. */
const readColors = (sentence: Locator) =>
  sentence.locator('[data-word]').evaluateAll((words) => words.map((word) => window.getComputedStyle(word.firstElementChild ?? word).color))
const fillOfDot = (page: Page) => dots(page, 'current').evaluate((dot) => (dot.firstElementChild?.clientWidth ?? 0) / dot.clientWidth)

test.describe('the way behind the user', () => {
  for (const theme of ['light', 'dark'] as const) {
    test(`typed words stay green, apart from the one in hand and the rest: ${theme}`, async ({ page }) => {
      await page.addInitScript((isDark) => localStorage.setItem('isOpenDarkModeAtom', JSON.stringify(isDark)), theme === 'dark')
      await open(page)
      const [one, two, three] = FIRST.split(' ')
      await type(page, `${one} ${two} ${three.slice(0, 1)}`)
      await expect.poll(async () => (await readColors(current(page))).slice(0, 3)).toEqual([RIGHT[theme], RIGHT[theme], RIGHT[theme]])
      // The letters of the word in hand that are still to come do not look like those of the next words.
      const letters = current(page).locator('[data-word]').nth(2).locator('span')
      const next = (await readColors(current(page)))[3]
      const rest = await letters.nth(1).evaluate((letter) => window.getComputedStyle(letter).color)
      expect(new Set([RIGHT[theme], next, rest]).size).toBe(3)
    })
  }

  test('a typed sentence stays green after a refresh, and one that was left out does not', async ({ page }) => {
    await open(page)
    await type(page, `${SENTENCES[0]} `)
    await expect.poll(() => readSentence(page)).toBe(SENTENCES[1])
    await page.keyboard.press('Enter')
    await expect.poll(() => readSentence(page)).toBe(SENTENCES[2])
    const isGreen = async (line: number) =>
      (await readColors(page.getByTestId('sentence').nth(line))).every((color) => color === RIGHT.light)
    await expect.poll(() => isGreen(0)).toBe(true)
    await page.reload()
    await expect.poll(() => readSentence(page)).toBe(SENTENCES[2])
    await expect.poll(() => isGreen(0)).toBe(true)
    expect(await isGreen(1)).toBe(false)
    expect(await isGreen(3)).toBe(false)
  })

  test('the mark of the sentence fills with the keys', async ({ page }) => {
    await open(page)
    const start = await fillOfDot(page)
    await type(page, FIRST.slice(0, Math.ceil(FIRST.length / 2)))
    await expect.poll(() => fillOfDot(page)).toBeGreaterThan(start)
    expect(await fillOfDot(page)).toBeLessThan(0.8)
    await type(page, FIRST.slice(Math.ceil(FIRST.length / 2)))
    await expect.poll(() => fillOfDot(page)).toBe(1)
  })
})

test.describe('typing', () => {
  test('no letter is lost, and the space leads to the next sentence', async ({ page }) => {
    await open(page)
    await type(page, FIRST)
    await expect(current(page).getByTestId('note')).toBeVisible()
    expect(await readSentence(page)).toBe(FIRST)
    await type(page, ' the pol')
    expect(await readSentence(page)).toBe(SENTENCES[1])
    await expect(right(page)).toHaveCount(6)
    await expect(accuracy(page)).toContainText('100%')
  })

  test('punctuation, capital letters and one space too many do not matter', async ({ page }) => {
    await open(page)
    await type(page, 'i had to cancel  the order because we didnt have enough money.  ')
    expect(await readSentence(page)).toBe(SENTENCES[1])
    await expect(accuracy(page)).toContainText('100%')
    await expect(dots(page, 'right')).toHaveCount(1)
  })

  test('strict typing wants all of it', async ({ page }) => {
    await open(page, { isStrict: true })
    await type(page, 'i')
    await expect(wrong(page)).toHaveCount(1)
    await expect(wrong(page)).toHaveCount(0)
    await page.waitForTimeout(700)
    await type(page, FIRST.slice(0, -1))
    await expect(current(page).getByTestId('note')).toBeHidden()
    await type(page, '.')
    await expect(current(page).getByTestId('note')).toBeVisible()
  })

  test('a mistake clears only its word, and the letters after it do not count', async ({ page }) => {
    await open(page)
    // All of it within the time in which a mistake goes unnoticed, on a slow computer too.
    await type(page, 'I had to cxncel', 90)
    await page.waitForTimeout(700)
    await expect(right(page)).toHaveCount('Ihadto'.length)
    await type(page, FIRST.slice('I had to '.length) + ' ', 40)
    await expect(dots(page, 'missed')).toHaveCount(1)
    await expect(accuracy(page)).toContainText('98%')
    await expect.poll(async () => (await readRecords(page))[0]?.mistakes).toEqual([{ word: 'cancel', count: 1 }])
  })

  test('input can stay after a mistake, and be corrected', async ({ page }) => {
    await open(page, { onMistake: 'continue' })
    await type(page, 'I hxd ')
    await expect(wrong(page)).toHaveCount(1)
    for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace')
    await expect(right(page)).toHaveCount(2)
    await type(page, 'ad')
    await expect(wrong(page)).toHaveCount(0)
    await type(page, FIRST.slice('I had'.length, -2) + 'x ')
    // The last word can be wrong too.
    expect(await readSentence(page)).toBe(SENTENCES[1])
  })

  test('keys count while a Chinese input method takes them', async ({ page }) => {
    await open(page)
    await page.evaluate(() => {
      for (const code of ['KeyI', 'Space', 'KeyH', 'KeyA', 'KeyD', 'Space', 'KeyT']) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code, key: 'Process', keyCode: 229, bubbles: true, cancelable: true }))
      }
    })
    await expect(right(page)).toHaveCount(5)
  })

  test('nothing moves while a sentence is typed', async ({ page }) => {
    await open(page)
    await page.waitForTimeout(700)
    const place = () =>
      current(page).evaluate((line) =>
        [...line.querySelectorAll('[data-word] > span, p, [data-testid="note"]')].map((element) => {
          const { left, top } = element.getBoundingClientRect()
          return [Math.round(left), Math.round(top)]
        }),
      )
    const words = async () => (await place()).slice(0, -1)
    const before = await words()
    await type(page, 'I had to cxn')
    await page.waitForTimeout(1000)
    expect(await words()).toEqual(before)
    await type(page, FIRST.slice('I had to '.length))
    await page.waitForTimeout(400)
    expect(await words()).toEqual(before)
  })

  test('arrows, Enter and a click change the sentence', async ({ page }) => {
    await open(page)
    await type(page, `${FIRST} the`)
    await page.keyboard.press('ArrowUp')
    expect(await readSentence(page)).toBe(FIRST)
    await expect(right(page)).toHaveCount(0)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    expect(await readSentence(page)).toBe(SENTENCES[2])
    await page.waitForTimeout(600)
    await page.getByTestId('sentence').nth(3).click()
    expect(await readSentence(page)).toBe(SENTENCES[3])
    await type(page, SENTENCES[3])
    await expect.poll(async () => (await readRecords(page)).map(({ isSkipped }) => !!isSkipped)).toEqual([false, true, false])
  })

  test('an open menu keeps the keys', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: '句子设置' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await type(page, 'I had')
    await expect(right(page)).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    await type(page, 'I had')
    await expect(right(page)).toHaveCount(4)
  })
})

test.describe('hints', () => {
  test('hidden words show up while Tab is held, and after some mistakes', async ({ page }) => {
    await open(page, { hint: 'translation' })
    const hint = current(page).locator('[data-state="hint"]')
    await expect(current(page).locator('[data-state="blank"]').first()).toHaveCSS('color', 'rgba(0, 0, 0, 0)')
    await page.keyboard.down('Tab')
    await expect(hint).toHaveCount(1)
    await page.keyboard.up('Tab')
    await expect(hint).toHaveCount(0)
    await type(page, 'i hx')
    await page.waitForTimeout(1000)
    await type(page, 'hx')
    await expect(hint).toHaveText(['h'])
    await page.waitForTimeout(1000)
    await type(page, 'hx')
    await expect(hint).toHaveText(['h', 'a', 'd'])
  })

  test('dictation keeps the translation to the end', async ({ page }) => {
    await open(page, { hint: 'dictation' })
    const translation = current(page).getByTestId('translation')
    await expect(translation).toBeHidden()
    await type(page, FIRST)
    await expect(translation).toBeVisible()
  })

  test('a sentence is read once, whatever comes before the first letter', async ({ page }) => {
    await useVoices(page)
    // Playwright counts as a user, so the browser would let the page play from the start.
    await page.addInitScript(() => {
      let hasBeenActive = false
      for (const type of ['keydown', 'pointerdown']) window.addEventListener(type, () => (hasBeenActive = true), true)
      Object.defineProperty(navigator, 'userActivation', { get: () => ({ hasBeenActive }) })
    })
    const [first, second] = SENTENCES
    for (const { act, text, plays } of [
      { act: () => page.keyboard.press('ArrowDown'), text: second, plays: [second] },
      { act: () => page.getByTestId('sentence').nth(1).click(), text: second, plays: [second] },
      { act: () => page.keyboard.press('Control+j'), text: first, plays: [first] },
      { act: () => page.getByRole('button', { name: /^朗读/ }).click(), text: first, plays: [first] },
    ]) {
      await open(page)
      expect(await readSpokenTexts(page)).toEqual([])
      await act()
      await expect.poll(() => readSpokenTexts(page)).toEqual(plays)
      await type(page, text.slice(0, 5), 100)
      // A second one would start within this time.
      await page.waitForTimeout(700)
      expect(await readSpokenTexts(page)).toEqual(plays)
      await page.evaluate(() => ['sentenceSessions', 'sentencePlaces'].forEach((key) => localStorage.removeItem(key)))
    }
  })

  test('the next sentence is read at once in a browser that does not tell whether the user has pressed a key', async ({ page }) => {
    await useVoices(page)
    await page.addInitScript(() => Object.defineProperty(navigator, 'userActivation', { get: () => undefined }))
    await open(page)
    await type(page, `${FIRST} `)
    await expect.poll(() => readSpokenTexts(page)).toEqual([FIRST, SENTENCES[1]])
  })

  test('a sentence that cuts another one off is read, also where the browser drops what comes right after that', async ({ page }) => {
    await useVoices(page)
    await page.addInitScript(() => {
      const synth: SpeechSynthesis = Object.getPrototypeOf(window.speechSynthesis)
      const { speak } = synth
      let isSpeaking = false
      let isDropping = false
      Object.defineProperty(synth, 'speaking', { get: () => isSpeaking })
      synth.cancel = () => {
        isSpeaking = false
        isDropping = true
        setTimeout(() => (isDropping = false))
      }
      synth.speak = (utterance) => {
        if (isDropping && isRepeated) return
        isRepeated = true
        isSpeaking = true
        speak.call(synth, utterance)
      }
      // The first sentence comes after a `cancel` that had nothing to stop.
      let isRepeated = false
    })
    await open(page)
    await type(page, 'I')
    await expect.poll(() => readSpokenTexts(page)).toEqual([FIRST])
    await page.waitForTimeout(100)
    await page.keyboard.press('Control+j')
    await expect.poll(() => readSpokenTexts(page)).toEqual([FIRST, FIRST])
  })

  test('sentences are read as a whole, and Youdao is not asked', async ({ page }) => {
    await useVoices(page)
    let requests = 0
    page.on('request', (request) => (requests += request.url().includes('dict.youdao.com') ? 1 : 0))
    await open(page)
    await type(page, 'I')
    await expect.poll(() => readSpokenTexts(page)).toEqual([FIRST])
    await page.keyboard.press('Control+j')
    await expect.poll(() => readSpokenTexts(page)).toEqual([FIRST, FIRST])
    expect(requests).toBe(0)
  })

  test('without an English voice, each word is read as it is typed', async ({ page }) => {
    await useVoices(page, [CHINESE_VOICE])
    await open(page)
    // The list of voices is given a second.
    await page.waitForTimeout(1200)
    const [first, ...others] = toWords(FIRST)
    await type(page, 'I')
    await expect.poll(() => readPlayedWords(page)).toEqual([first])
    await type(page, ' h')
    await expect.poll(() => readPlayedWords(page)).toEqual([first, 'had'])
    // The rest of the word does not read it again, but the key for it does.
    await type(page, 'ad')
    await page.keyboard.press('Control+j')
    await expect.poll(() => readPlayedWords(page)).toEqual([first, 'had', 'had'])
    await type(page, FIRST.slice('I had'.length), 60)
    await expect.poll(() => readPlayedWords(page)).toEqual([first, 'had', ...others])
    expect(await readSpoken(page)).toEqual([])
    await page.getByRole('button', { name: '句子设置' }).click()
    await expect(page.getByText('已改为逐词朗读')).toBeVisible()
  })

  test('without an English voice, a user who begins at once hears each word once', async ({ page }) => {
    await useVoices(page, [CHINESE_VOICE])
    await open(page)
    // The list of voices is given a second, and the first words are typed before that.
    await page.waitForTimeout(600)
    await type(page, 'I had to cancel', 300)
    const words = await readPlayedWords(page)
    expect(words).toEqual(['I', 'had', 'to', 'cancel'].slice(-words.length))
    expect(words.length).toBeGreaterThanOrEqual(3)
  })

  test('a word can be read again after an error of the audio device', async ({ page }) => {
    await useVoices(page, [CHINESE_VOICE])
    await page.addInitScript(() => {
      // The sound has loaded, and fails once it plays.
      const NativeAudio = window.Audio
      window.Audio = function (src?: string) {
        const audio = new NativeAudio(src)
        audio.addEventListener('playing', () => setTimeout(() => audio.dispatchEvent(new Event('error'))))
        return audio
      } as unknown as typeof Audio
    })
    await open(page)
    await page.waitForTimeout(1200)
    await type(page, 'I h')
    await expect.poll(() => readPlayedWords(page)).toEqual(['I', 'had'])
    await page.waitForTimeout(300)
    await page.keyboard.press('Control+j')
    await expect.poll(() => readPlayedWords(page)).toEqual(['I', 'had', 'had'])
    await expect(page.getByText(UNREADABLE)).toBeHidden()
  })

  test('read word by word, a hidden word is not given away', async ({ page }) => {
    await useVoices(page, [CHINESE_VOICE])
    await open(page, { hint: 'translation' })
    await page.waitForTimeout(1200)
    await type(page, 'I ha')
    await expect.poll(() => readPlayedWords(page)).toEqual(['I'])
    await type(page, 'd')
    await expect.poll(() => readPlayedWords(page)).toEqual(['I', 'had'])
  })

  test('read word by word, dictation reads a word before it is typed', async ({ page }) => {
    await useVoices(page, [CHINESE_VOICE])
    await open(page, { hint: 'dictation', isReadAloud: false })
    await page.waitForTimeout(1200)
    // The first key only makes the browser play something.
    await type(page, 'I')
    await expect.poll(() => readPlayedWords(page)).toEqual(['I'])
    await type(page, ' ')
    await expect.poll(() => readPlayedWords(page)).toEqual(['I', 'had'])
    await type(page, 'had ')
    await expect.poll(() => readPlayedWords(page)).toEqual(['I', 'had', 'to'])
  })

  test('read aloud can be off without an English voice', async ({ page }) => {
    await useVoices(page, [CHINESE_VOICE])
    let requests = 0
    page.on('request', (request) => (requests += request.url().includes('dict.youdao.com') ? 1 : 0))
    await open(page, { isReadAloud: false })
    await page.waitForTimeout(1200)
    await type(page, 'I had to ')
    expect(await readPlayedWords(page)).toEqual([])
    expect(requests).toBe(0)
    await page.keyboard.press('Control+j')
    await expect.poll(() => readPlayedWords(page)).toEqual(['cancel'])
  })

  test('the words can be chosen where a voice could read the sentences', async ({ page }) => {
    await useVoices(page)
    await open(page)
    await type(page, 'I')
    await expect.poll(() => readSpokenTexts(page)).toEqual([FIRST])
    expect(await readPlayedWords(page)).toEqual([])

    await page.getByRole('button', { name: '句子设置' }).click()
    await expect(page.getByText('使用电脑自带的语音')).toBeVisible()
    await page.getByRole('radio', { name: '逐词' }).click()
    await expect(page.getByText('打到哪个词，就朗读哪个词，需要联网')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    await type(page, ' had')
    await expect.poll(() => readPlayedWords(page)).toEqual(['had'])
    await page.getByRole('button', { name: '朗读当前的词' }).click()
    await expect.poll(() => readPlayedWords(page)).toEqual(['had', 'had'])
    expect(await readSpokenTexts(page)).toEqual([FIRST])

    // The choice stays, and the next sentence is not read as a whole either.
    await page.reload()
    await expect(current(page)).toBeVisible()
    await page.keyboard.press('Enter')
    await type(page, SENTENCES[1].split(' ')[0])
    await expect.poll(() => readPlayedWords(page)).toEqual(toWords(SENTENCES[1]).slice(0, 1))
    expect(await readSpoken(page)).toEqual([])

    await page.getByRole('button', { name: '句子设置' }).click()
    await page.getByRole('radio', { name: '整句' }).click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    await page.keyboard.press('Control+j')
    await expect.poll(() => readSpokenTexts(page)).toEqual([SENTENCES[1]])
    await type(page, ' ')
    await type(page, SENTENCES[1].split(' ')[1])
    expect(await readPlayedWords(page)).toHaveLength(1)
  })

  test('with the words chosen, dictation reads each of them, and says so when the network is gone', async ({ page }) => {
    await useVoices(page)
    await loseWords(page, (word) => ['had', 'to'].includes(word))
    await open(page, { hint: 'dictation', readBy: 'word' })
    // The first key only makes the browser play something.
    await type(page, 'I')
    await expect.poll(() => readPlayedWords(page)).toEqual(['I'])
    await type(page, ' had ')
    await expect(page.getByText('暂时无法朗读单词，不能听写')).toBeVisible()
    await type(page, 'to ')
    await expect.poll(() => readPlayedWords(page)).toEqual(['I', 'cancel'])
    await expect(page.getByText('暂时无法朗读单词')).toBeHidden()
    expect(await readSpoken(page)).toEqual([])
  })

  test('with the words chosen, a hidden word is not given away', async ({ page }) => {
    await useVoices(page)
    await open(page, { hint: 'translation', readBy: 'word' })
    await type(page, 'I ha')
    await expect.poll(() => readPlayedWords(page)).toEqual(['I'])
    await type(page, 'd')
    await expect.poll(() => readPlayedWords(page)).toEqual(['I', 'had'])
    await type(page, FIRST.slice('I had'.length), 60)
    // The sentence is not read once more at its end.
    expect(await readSpoken(page)).toEqual([])
  })

  test('a lost network in the middle of dictation is noticed, although some words are loaded', async ({ page }) => {
    await useVoices(page, [CHINESE_VOICE])
    await loseWords(page, (word) => ['had', 'to'].includes(word))
    await open(page, { hint: 'dictation' })
    await page.waitForTimeout(1200)
    await type(page, 'I ')
    await expect.poll(() => readPlayedWords(page)).toEqual(['I'])
    // One missing word can be a gap of Youdao.
    await expect(page.getByText(UNREADABLE)).toBeHidden()
    await type(page, 'had ')
    await expect(page.getByText(UNREADABLE)).toBeVisible()
    await type(page, 'to ')
    await expect.poll(() => readPlayedWords(page)).toEqual(['I', 'cancel'])
    await expect(page.getByText(UNREADABLE)).toBeHidden()
  })

  test('a word that could not be loaded is tried again when the network is back', async ({ page }) => {
    await useVoices(page, [CHINESE_VOICE])
    let isOffline = true
    await loseWords(page, () => isOffline)
    await open(page)
    await page.waitForTimeout(1200)
    await type(page, 'I')
    await expect(page.getByText(UNREADABLE)).toBeHidden()
    isOffline = false
    // A failed word is left alone for five seconds.
    await page.waitForTimeout(5500)
    expect(await readPlayedWords(page)).toEqual([])
    await page.keyboard.press('Control+j')
    await expect.poll(() => readPlayedWords(page)).toEqual(['I'])
  })

  test('a voice that comes late does not speak over the words', async ({ page }) => {
    await useVoices(page, [CHINESE_VOICE])
    await open(page)
    await page.waitForTimeout(1200)
    await type(page, 'I')
    await expect.poll(() => readPlayedWords(page)).toEqual(['I'])
    await page.evaluate(() => {
      const isPlaying: boolean[] = []
      Object.assign(window, { __isPlayingAtStart: isPlaying })
      // The sound of these tests is over at once, and a machine without an audio device does not play it at all.
      const audios = new Set<HTMLMediaElement>()
      HTMLAudioElement.prototype.play = async function () {
        audios.add(this)
      }
      HTMLAudioElement.prototype.pause = function () {
        audios.delete(this)
      }
      Object.defineProperty(HTMLAudioElement.prototype, 'paused', {
        get(this: HTMLAudioElement) {
          return !audios.has(this)
        },
      })
      const voice = { name: 'Samantha', lang: 'en-US', voiceURI: 'Samantha', localService: true } as SpeechSynthesisVoice
      const synth: SpeechSynthesis = Object.getPrototypeOf(window.speechSynthesis)
      synth.getVoices = () => [voice]
      synth.speak = (utterance) => {
        setTimeout(() => {
          const wasPlaying = audios.size > 0
          utterance.onstart?.({} as SpeechSynthesisEvent)
          isPlaying.push(wasPlaying, audios.size > 0)
        }, 500)
      }
    })
    await page.keyboard.press('ArrowDown')
    await type(page, 'T')
    // The word was on, and the sentence has stopped it.
    await expect
      .poll(() => page.evaluate(() => (window as Window & { __isPlayingAtStart?: boolean[] }).__isPlayingAtStart))
      .toEqual([true, false])
  })

  test('the words take over from a voice without a sound', async ({ page }) => {
    await useVoices(page, [{ ...SAMANTHA, endsAtOnce: true }])
    await open(page, { hint: 'dictation' })
    await type(page, 'I')
    await expect.poll(() => readPlayedWords(page), { timeout: 2000 }).toEqual(['I'])
  })

  test('the words take over when the only voice, from the internet, does not work', async ({ page }) => {
    await useVoices(page, [{ name: 'Google US English', isOnline: true, error: 'network' }])
    await open(page)
    await type(page, 'I')
    await expect.poll(() => readSpokenTexts(page)).toEqual([FIRST])
    // Whether the voice fails before the first letter or after it, the word is read.
    await expect.poll(() => readPlayedWords(page)).toEqual(['I'])
    await type(page, ' h')
    await expect.poll(() => readPlayedWords(page)).toEqual(['I', 'had'])
    // The next sentence does not wait for that voice again.
    await page.keyboard.press('ArrowDown')
    await type(page, 'T')
    await expect.poll(() => readPlayedWords(page)).toEqual(['I', 'had', 'the'])
    expect(await readSpokenTexts(page)).toEqual([FIRST])
  })

  for (const { accent, voice } of [
    { accent: 'us', voice: 'Samantha' },
    { accent: 'uk', voice: 'Daniel' },
  ]) {
    test(`the ${accent} voice is not one of the old synthetic ones`, async ({ page }) => {
      await loseWords(page)
      await useVoices(page, [
        { name: 'Tingting', lang: 'zh-CN' },
        { name: 'Flo (English (United Kingdom))', lang: 'en-GB' },
        { name: 'Flo' },
        { name: 'Albert' },
        { name: 'Fred' },
        { name: 'Google US English', isOnline: true },
        { name: 'Google UK English Female', lang: 'en-GB', isOnline: true },
        { name: 'Daniel', lang: 'en_GB' },
        SAMANTHA,
      ])
      await page.addInitScript((type) => {
        const config = JSON.parse(localStorage.getItem('pronunciation') ?? '{}')
        localStorage.setItem('pronunciation', JSON.stringify({ ...config, type }))
      }, accent)
      await open(page)
      await type(page, 'I')
      await expect.poll(() => readSpoken(page)).toEqual([{ text: FIRST, voice }])
    })
  }

  for (const failure of [{ error: 'network' }, { isSilent: true }]) {
    test(`an online voice that ${failure.error ? 'fails' : 'never starts'} gives way to one of the system`, async ({ page }) => {
      await loseWords(page)
      await useVoices(page, [
        { name: 'Microsoft David - English (United States)' },
        { name: 'Microsoft Aria Online (Natural) - English (United States)', isOnline: true, ...failure },
      ])
      await open(page)
      await type(page, 'I')
      const [aria, david] = [/Aria/, /David/].map((name) => ({ text: FIRST, voice: expect.stringMatching(name) }))
      await expect.poll(() => readSpoken(page)).toEqual([aria, david])
      // The next time, there is no wait.
      await page.keyboard.press('Control+j')
      await expect.poll(() => readSpoken(page)).toEqual([aria, david, david])
    })
  }

  test('without an English voice, dictation says so and leads to another way', async ({ page }) => {
    await loseWords(page)
    await useVoices(page, [{ name: 'Microsoft Huihui - Chinese (Simplified, PRC)', lang: 'zh-CN' }])
    await open(page, { hint: 'dictation' })
    await type(page, 'x')
    await expect(page.getByText(`${UNREADABLE}，不能听写`)).toBeVisible()
    await page.getByRole('button', { name: '换成「只看中文」' }).click()
    await expect(page.getByText(UNREADABLE)).toBeHidden()
    await expect(current(page).getByTestId('translation')).toBeVisible()
    await type(page, `${FIRST} `)
    await expect(dots(page, 'right')).toHaveCount(1)
    expect(await readSpoken(page)).toEqual([])
  })

  test('without an English voice, the other ways stay quiet until the user wants to listen', async ({ page }) => {
    await loseWords(page)
    await useVoices(page, [{ name: 'Microsoft Huihui - Chinese (Simplified, PRC)', lang: 'zh-CN' }])
    await open(page)
    await type(page, 'I ')
    await expect(page.getByText(UNREADABLE)).toBeHidden()
    await page.keyboard.press('Control+j')
    await expect(page.getByText(UNREADABLE)).toBeVisible()
    await page.getByRole('button', { name: '关闭', exact: true }).click()
    await expect(page.getByText(UNREADABLE)).toBeHidden()
    // The keys still go to the sentence.
    await type(page, 'had')
    await expect(right(page).last()).toHaveText('d')
  })

  test('a voice that never starts is not waited for in dictation', async ({ page }) => {
    await loseWords(page)
    await useVoices(page, [{ ...SAMANTHA, isSilent: true }])
    await open(page, { hint: 'dictation' })
    await type(page, 'I')
    await expect(page.getByText(`${UNREADABLE}，不能听写`)).toBeVisible()
  })

  test('an English voice that is listed late still reads the first sentence', async ({ page }) => {
    await loseWords(page)
    await useVoices(page, [{ name: 'Tingting', lang: 'zh-CN' }, SAMANTHA])
    await page.addInitScript(() => {
      // The site waits a second for the voices. A busy machine can need longer than that for the steps below.
      const { setTimeout } = window
      window.setTimeout = ((run: TimerHandler, time?: number, ...rest: unknown[]) =>
        setTimeout(run, time === 1000 ? 60_000 : time, ...rest)) as typeof window.setTimeout
      const all = window.speechSynthesis.getVoices()
      let voices = all.slice(0, 1)
      Object.getPrototypeOf(window.speechSynthesis).getVoices = () => voices
      Object.assign(window, {
        __addVoices: () => {
          voices = all
          window.speechSynthesis.dispatchEvent(new Event('voiceschanged'))
        },
      })
    })
    await open(page)
    await type(page, 'I')
    await page.waitForTimeout(400)
    expect(await readSpoken(page)).toEqual([])
    await page.evaluate(() => (window as unknown as { __addVoices: () => void }).__addVoices())
    await expect.poll(() => readSpoken(page)).toEqual([{ text: FIRST, voice: 'Samantha' }])
  })
})

test.describe('a group', () => {
  const group = SENTENCES.slice(0, 10)
  const nextGroup = SENTENCES.slice(10, 20)

  test('goes twice on the first day, and once from the translation on the next', async ({ page }) => {
    await open(page)
    await type(page, `${group.join(' ')} `)
    // The missed words of the first time would be hidden too.
    await expect(current(page)).toHaveAttribute('data-mode', 'cloze')
    await expect(current(page).locator('[data-state="blank"]')).toHaveCount('cancel'.length)
    await expect(page.getByTestId('sentence').nth(9)).toBeHidden()
    await type(page, `${group.join(' ')} `)
    await expect(page.getByRole('heading', { name: '这一组打完了，一次都没错' })).toBeVisible()
    await expect(page.getByText('明天将先复习 10 句')).toBeVisible()
    expect(await readRecords(page)).toHaveLength(20)

    await goToNextDay(page)
    await expect(page.getByText('第 2 组')).toBeVisible()
    await expect(page.getByTestId('dot')).toHaveCount(30)
    await expect(current(page)).toHaveAttribute('data-mode', 'translation')
    // The latest and the worst go first, so the order can differ.
    for (let i = 0; i < 10; i++) await type(page, `${await readSentence(page)} `)
    await type(page, `${[...nextGroup, ...nextGroup].join(' ')} `)
    await expect(page.getByRole('heading', { name: '一次都没错' })).toBeVisible()
    await expect(page.getByText('明天将先复习 10 句')).toBeVisible()

    // The first ten come after two more days, not after one.
    await goToNextDay(page)
    await expect(page.getByTestId('dot')).toHaveCount(30)
    expect(nextGroup).toContain(await readSentence(page))
    await goToNextDay(page)
    expect([...group, ...nextGroup]).toContain(await readSentence(page))
  })

  test('the word is hidden together with the letters that belong to it', async ({ page }) => {
    await page.route('**/examples/cet4.*.json', async (route) => {
      const examples = await (await route.fetch()).json()
      examples.cancel = { en: "The brigand's plan was to rob the bank.", zh: '强盗的计划是抢劫银行。', form: 'brigand' }
      await route.fulfill({ json: examples })
    })
    await open(page)
    await type(page, `The brigand's plan was to rob the bank. ${group.slice(1).join(' ')} `)
    await expect(current(page)).toHaveAttribute('data-mode', 'cloze')
    await expect(current(page).locator('[data-word]:has([data-state="blank"])')).toHaveText(["brigand's"])
    await type(page, 'the brigands plan')
    await expect(right(page)).toHaveCount('Thebrigandsplan'.length + 1)
  })

  test('mistakes come back in the second part, in the results and tomorrow', async ({ page }) => {
    await open(page)
    await type(page, 'I had to cancel the oxder')
    await page.waitForTimeout(1000)
    await type(page, `${FIRST.slice('I had to cancel the '.length)} ${group.slice(1).join(' ')} `)
    const blank = current(page).locator('[data-word]:has([data-state="blank"])')
    await expect(blank).toHaveText(['cancel', 'order'])
    await type(page, `${group.join(' ')} `)
    await expect(page.getByRole('heading', { name: '这一组打完了', exact: true })).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: 'order' })).toContainText('打错 1 次')
    await page.getByRole('button', { name: '再打出错的 1 句' }).click()
    await expect(page.getByTestId('sentence')).toHaveCount(1)
    await expect(blank).toHaveText(['cancel', 'order'])
    await type(page, `${FIRST} `)
    await expect(page.getByRole('heading', { name: '又打了一遍' })).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(page.getByText('第 2 组')).toBeVisible()
    expect(await readSentence(page)).toBe(nextGroup[0])
  })

  test('another group can be chosen', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: '第 1 组' }).click()
    await page.getByRole('option', { name: /第 3 组/ }).click()
    await expect.poll(() => readSentence(page)).toBe(SENTENCES[20])
    await page.reload()
    await expect.poll(() => readSentence(page)).toBe(SENTENCES[20])
  })

  /** Leaves the first group for the last one, and skips it with a key that stays down at the end. */
  async function skipLastGroup(page: Page) {
    await page.getByRole('button', { name: '第 1 组' }).click()
    await page.getByRole('option').last().click()
    await expect(page.getByRole('listbox')).toBeHidden()
    await expect.poll(() => readSentence(page)).not.toBe(FIRST)
    for (let left = await page.getByTestId('sentence').count(); left > 1; left--) await page.keyboard.press('Enter')
    for (let i = 0; i < 4; i++) await page.keyboard.down('Enter')
    await page.keyboard.up('Enter')
  }

  test('after the last group come the ones before that were left out', async ({ page }) => {
    await open(page, { hint: 'copy' })
    await skipLastGroup(page)
    await expect(page.getByText('接下来练习前面未打过的例句')).toBeVisible()
    await expect(page.getByText('这本词典的例句已全部练习')).toBeHidden()
    await page.keyboard.press('Enter')
    await expect.poll(() => readSentence(page)).toBe(FIRST)
  })

  test('the last group leads to another dictionary once all is typed', async ({ page }) => {
    await open(page, { hint: 'copy' })
    await addRecords(
      page,
      words.map((word, i) => sentence(`0-${i}`, { word, mode: 'copy' })),
    )
    await page.reload()
    await expect(current(page)).toBeVisible()
    await page.getByRole('button', { name: /第 \d+ 组/ }).click()
    await page.getByRole('option').first().click()
    await expect.poll(() => readSentence(page)).toBe(FIRST)
    await skipLastGroup(page)
    await expect(page.getByText('这本词典的例句已全部练习')).toBeVisible()
    await page.reload()
    await expect(page.getByText('这本词典的例句已全部练习')).toBeVisible()
    await page.getByRole('button', { name: '从第 1 组再打' }).click()
    await expect.poll(() => readSentence(page)).toBe(FIRST)
  })

  test('a look at another way to type does not start the group over', async ({ page }) => {
    await open(page)
    await type(page, `${group.slice(0, 3).join(' ')} `)
    for (const name of ['只看中文', '自动']) {
      await page.getByRole('button', { name: /^提示/ }).click()
      await page.getByRole('menuitemradio', { name: new RegExp(`^${name}`) }).click()
      await expect.poll(() => readSentence(page)).toBe(name === '自动' ? group[3] : FIRST)
    }
    await expect(dots(page, 'right')).toHaveCount(3)
  })
})

test.describe('records', () => {
  /** The keys of the first record, with the count of the times in place of the times themselves. */
  const readKeys = async (page: Page) => {
    const [record] = await readRecords(page)
    return record?.keys?.map(({ timing, ...keys }) => ({ ...keys, timeCount: timing.length }))
  }
  const keysOf = (words: string[]) => words.map((word) => ({ word, timeCount: word.length - 1 }))
  /** The sentence is typed with its last letter. The full stop after it is too late for the record. */
  const FIRST_WORDS = FIRST.replace(/\.$/, '').split(' ')

  test('a record has the keys of each word: the characters that were typed, the time of each, and the wrong keys', async ({ page }) => {
    await open(page)
    await type(page, 'i had to cx')
    // The word starts over.
    await expect(right(page)).toHaveCount(6)
    // Without the capital letter, the apostrophe and the full stop, which do not have to be typed.
    await type(page, 'cancel the order because we didnt have enough money', 30)
    const words = ['I', 'had', 'to', 'cancel', 'the', 'order', 'because', 'we', 'didnt', 'have', 'enough', 'money']
    const expected = keysOf(words)
    Object.assign(expected[3], { mistakes: { 1: ['x'] } })
    await expect.poll(() => readKeys(page)).toEqual(expected)

    const [{ keys = [], time }] = await readRecords(page)
    const times = keys.flatMap(({ timing }) => timing)
    expect(times.every((gap) => Number.isInteger(gap) && gap >= 0)).toBe(true)
    // The last eight words were typed with 30 ms between two keys. The time of the sentence has the spaces as well.
    const lastTimes = keys.slice(4).flatMap(({ timing }) => timing)
    expect(Math.min(...lastTimes)).toBeGreaterThanOrEqual(15)
    expect(times.reduce((sum, gap) => sum + gap, 0)).toBeLessThanOrEqual(time)
  })

  test('with input that stays, a wrong key is kept at its place, also after it is corrected', async ({ page }) => {
    await open(page, { onMistake: 'continue' })
    await type(page, 'I hxd tx')
    await page.keyboard.press('Backspace')
    await type(page, `o${FIRST.slice('I had to'.length)}`)
    const expected = keysOf(FIRST_WORDS)
    Object.assign(expected[1], { mistakes: { 1: ['x'] } })
    Object.assign(expected[2], { mistakes: { 1: ['x'] } })
    await expect.poll(() => readKeys(page)).toEqual(expected)
  })

  test('the keys of a word that was not in view say so', async ({ page }) => {
    await open(page, { hint: 'translation' })
    await type(page, FIRST)
    await expect.poll(() => readKeys(page)).toEqual(keysOf(FIRST_WORDS).map((keys) => ({ ...keys, isHidden: true })))
  })

  test('a refresh keeps the wrong keys of the current sentence', async ({ page }) => {
    await open(page)
    await type(page, 'I hxd')
    await expect(right(page)).toHaveCount(1)
    await page.reload()
    await expect(current(page)).toBeVisible()
    await type(page, FIRST)
    const expected = keysOf(FIRST_WORDS)
    Object.assign(expected[1], { mistakes: { 1: ['x'] } })
    await expect.poll(() => readKeys(page)).toEqual(expected)
  })

  test('a record that is saved on the next visit, or twice, keeps its keys', async ({ page }) => {
    await open(page)
    await page.evaluate(() => {
      IDBObjectStore.prototype.put = () => {
        throw new DOMException('full', 'QuotaExceededError')
      }
    })
    await type(page, FIRST)
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('unsavedSentences') ?? '[]').length)).toBe(1)
    await page.reload()
    await expect.poll(() => readKeys(page)).toEqual(keysOf(FIRST_WORDS))

    // The page closes after the database has the record, and before the copy is gone. The copy is saved once more.
    const [record] = await readRecords(page)
    await page.evaluate((record) => localStorage.setItem('unsavedSentences', JSON.stringify([record])), record)
    await page.reload()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('unsavedSentences'))).toBeNull()
    expect(await readRecords(page)).toEqual([record])
  })

  test('a refresh keeps the place and the mistakes of the current sentence', async ({ page }) => {
    await open(page)
    await type(page, `${FIRST} the pxlice`)
    await page.reload()
    await expect(current(page)).toBeVisible()
    expect(await readSentence(page)).toBe(SENTENCES[1])
    await expect(dots(page, 'right')).toHaveCount(1)
    await type(page, `${SENTENCES[1]} `)
    await expect(dots(page, 'missed')).toHaveCount(1)
    await expect
      .poll(async () => (await readRecords(page)).map(({ mistakes, wrongCount }) => [mistakes, wrongCount]))
      .toEqual([
        [[], 0],
        [[{ word: 'police', count: 1 }], 1],
      ])
  })

  test('a refresh before the space goes on with the next sentence', async ({ page }) => {
    await open(page)
    await type(page, FIRST)
    await page.reload()
    await expect.poll(() => readSentence(page)).toBe(SENTENCES[1])
    expect(await readRecords(page)).toHaveLength(1)
    const once = SENTENCES.slice(0, 10)
    await type(page, `${once.slice(1).join(' ')} ${once.join(' ')}`)
    await expect.poll(async () => (await readRecords(page)).length).toBe(20)
    await page.reload()
    await expect.poll(() => readSentence(page)).toBe(SENTENCES[10])
  })

  test('another dictionary for the words, in another tab, does not change the sentences on show', async ({ page, context }) => {
    await open(page)
    await type(page, 'I had to')
    const other = await context.newPage()
    await other.goto('/gallery')
    await other.evaluate(() => localStorage.setItem('currentDict', JSON.stringify('cet6')))
    await page.waitForTimeout(500)
    expect(await readSentence(page)).toBe(FIRST)
    await type(page, FIRST.slice('I had to'.length))
    await expect.poll(async () => (await readRecords(page)).map(({ dict }) => dict)).toEqual(['cet4'])
  })

  test('a failed write is shown, and tried again', async ({ page }) => {
    await open(page)
    await page.evaluate(() => {
      const state = window as Window & { __isFull?: boolean }
      state.__isFull = true
      const put = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<typeof put>) {
        if (state.__isFull) throw new DOMException('full', 'QuotaExceededError')
        return put.apply(this, args)
      }
    })
    await type(page, `${FIRST} `)
    await expect(page.getByRole('alert')).toContainText('未能保存到浏览器')
    expect(await readRecords(page)).toHaveLength(0)
    // The practice goes on.
    await type(page, `${SENTENCES[1]} `)
    await page.evaluate(() => ((window as Window & { __isFull?: boolean }).__isFull = false))
    await page.getByRole('button', { name: '重新保存' }).click()
    await expect(page.getByRole('alert')).toBeHidden()
    expect((await readRecords(page)).map(({ word }) => word)).toEqual(['cancel', 'explosive'])
  })

  test('a record that was not saved before the page closed is saved on the next visit', async ({ page }) => {
    await open(page)
    await page.evaluate(() => {
      IDBObjectStore.prototype.put = () => {
        throw new DOMException('full', 'QuotaExceededError')
      }
    })
    await type(page, FIRST)
    await page.reload()
    await expect.poll(async () => (await readRecords(page)).map(({ word }) => word)).toEqual(['cancel'])
    expect(await page.evaluate(() => localStorage.getItem('unsavedSentences'))).toBeNull()
  })

  test('the last letter is enough for a record', async ({ page }) => {
    await open(page)
    await type(page, FIRST.slice(0, -1))
    const other = await page.context().newPage()
    await page.close()
    await other.goto('/')
    await other.goto('/sentences')
    await expect.poll(() => readRecords(other).then((records) => records.length)).toBe(1)
  })

  test('two tabs keep the records of both', async ({ page }) => {
    await open(page)
    const other = await page.context().newPage()
    await other.goto('/sentences')
    await expect(current(other)).toBeVisible()
    await type(page, `${SENTENCES.slice(0, 3).join(' ')} `)
    await type(other, `${SENTENCES[0]} `)
    await expect.poll(async () => (await readRecords(page)).length).toBe(4)
    await other.reload()
    // All results are there, no matter which tab was the last one.
    await expect(dots(other, 'right').or(dots(other, 'current'))).toHaveCount(3)
  })

  test('without a database, the practice still works', async ({ page }) => {
    await page.addInitScript(() => {
      const open = IDBFactory.prototype.open
      IDBFactory.prototype.open = function (this: IDBFactory, name: string, version?: number) {
        if (name === 'SentenceDB') throw new DOMException('denied', 'SecurityError')
        return open.call(this, name, version)
      }
    })
    await open(page)
    await type(page, `${FIRST} `)
    expect(await readSentence(page)).toBe(SENTENCES[1])
    await expect(page.getByRole('alert')).toBeVisible()
  })

  test('without a storage for the place, the practice goes on and says so', async ({ page }) => {
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('full', 'QuotaExceededError')
      }
    })
    await open(page)
    await type(page, `${SENTENCES[0]} ${SENTENCES[1]}`)
    await expect(page.getByRole('alert')).toBeVisible()
    await expect.poll(async () => (await readRecords(page)).length).toBe(2)
    await page.getByRole('alert').getByRole('button', { name: '关闭' }).click()
    await type(page, ` ${SENTENCES[2]}`)
    await expect.poll(async () => (await readRecords(page)).length).toBe(3)
    await expect(page.getByRole('alert')).toBeHidden()
  })

  test('a record from the future does not put off the review', async ({ page }) => {
    await open(page)
    await type(page, `${[...SENTENCES.slice(0, 10), ...SENTENCES.slice(0, 10)].join(' ')} `)
    await expect(page.getByRole('heading', { name: '一次都没错' })).toBeVisible()
    await goToNextDay(page, -400)
    // The real day is not known, so all of it is due. After that, the days count as always.
    await expect(page.getByTestId('dot')).toHaveCount(30)
    for (let i = 0; i < 10; i++) await type(page, `${await readSentence(page)} `)
    await type(page, `${[...SENTENCES.slice(10, 20), ...SENTENCES.slice(10, 20)].join(' ')} `)
    await expect(page.getByText('明天将先复习 10 句')).toBeVisible()
  })
})

test.describe('invitation to donate', () => {
  const later = (page: Page) => page.getByRole('dialog').getByRole('button', { name: '下次再说' })
  /** Types the first group without a mistake, after `count` sentences from other days. */
  async function finishGroup(page: Page, count: number, donation?: Record<string, unknown>) {
    if (donation) await page.addInitScript((donation) => localStorage.setItem('donation', JSON.stringify(donation)), donation)
    await open(page)
    await addRecords(
      page,
      Array.from({ length: count }, (_, i) => sentence(`0-${i}`, { mode: 'copy' })),
    )
    await type(page, `${[...SENTENCES.slice(0, 10), ...SENTENCES.slice(0, 10)].join(' ')} `)
    await expect(page.getByRole('heading', { name: '一次都没错' })).toBeVisible()
  }

  test('comes after a group, not again on the same day, and leaves the keys to the results', async ({ page }) => {
    await finishGroup(page, 80)
    await expect(page.getByRole('heading', { name: '这一组，一个都没错' })).toBeVisible()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(500)
    await expect(later(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await page.keyboard.press('Enter')
    await expect.poll(() => readSentence(page)).toBe(SENTENCES[10])
    await type(page, `${[...SENTENCES.slice(10, 20), ...SENTENCES.slice(10, 20)].join(' ')} `)
    await expect(page.getByRole('heading', { name: '一次都没错' })).toBeVisible()
    // Longer than the results stay alone.
    await page.waitForTimeout(4000)
    await expect(later(page)).toBeHidden()
  })

  test('counts the sentences', async ({ page }) => {
    // Three days after the last invitation, another one can come.
    await finishGroup(page, 180, { supports: [], shown: {}, dismissals: 1, deferrals: 0, lastShownAt: Date.now() - 3 * DAY * 1000 })
    await expect(page.getByRole('heading', { name: '200 个句子，亮起一座小镇' })).toBeVisible()
  })

  const history = { supports: [], shown: {}, dismissals: 0, deferrals: 0 }
  for (const { name, count, donation } of [
    { name: 'someone new', count: 79 },
    {
      name: 'someone who was invited after words two days ago',
      count: 180,
      donation: { ...history, lastShownAt: Date.now() - 2 * DAY * 1000 },
    },
    {
      name: 'someone who donated 29 days ago',
      count: 180,
      donation: { ...history, supports: [{ at: Date.now() - 29 * DAY * 1000, amount: 12 }] },
    },
  ]) {
    test(`does not come for ${name}`, async ({ page }) => {
      await finishGroup(page, count, donation)
      await page.waitForTimeout(4000)
      await expect(later(page)).toBeHidden()
    })
  }
})

test.describe('backup', () => {
  for (const [count, isShown] of [
    [180, true],
    [179, false],
  ] as const) {
    test(`the results ${isShown ? 'offer' : 'do not offer'} a copy after ${count + 20} sentences`, async ({ page }) => {
      // No invitation to donate can come today.
      const donation = { supports: [], shown: {}, lastShownAt: Date.now() - DAY * 1000, dismissals: 3, deferrals: 0 }
      await page.addInitScript((donation) => localStorage.setItem('donation', JSON.stringify(donation)), donation)
      // As in the browsers that can't save to a folder. The folder has its tests in auto-save.spec.ts.
      await page.addInitScript(() => delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker)
      await open(page)
      // Copied sentences do not come back for a review.
      await addRecords(
        page,
        Array.from({ length: count }, (_, i) => sentence(`0-${i}`, { mode: 'copy' })),
      )
      await type(page, `${[...SENTENCES.slice(0, 10), ...SENTENCES.slice(0, 10)].join(' ')} `)
      await expect(page.getByRole('heading', { name: '一次都没错' })).toBeVisible()
      const reminder = page.getByText(/你的 200 条练习记录/)
      if (!isShown) {
        await page.waitForTimeout(1000)
        await expect(reminder).toBeHidden()
        return
      }
      await expect(reminder).toBeVisible()
      const download = page.waitForEvent('download')
      await page.getByRole('button', { name: '开启' }).click()
      await download
      await expect(page.getByText('已开启，以后每周最多一份。请到「下载」里确认第一份已经在了。')).toBeVisible()
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem('backupInfo') ?? '{}'))).toMatchObject({
        backupCount: 200,
        isAutoDownload: true,
      })
      await page.keyboard.press('Enter')
      await expect.poll(() => readSentence(page)).toBe(SENTENCES[10])
    })
  }

  test('the records move to another browser, once, and can be taken back', async ({ page, browser }) => {
    await open(page)
    await type(page, `${SENTENCES.slice(0, 2).join(' ')} `)
    await expect.poll(async () => (await readRecords(page)).length).toBe(2)
    const records = await readRecords(page)
    await page.goto('/')
    await openData(page)
    const backup = { ...(await saveBackup(page)) } as BackupFile & { sentences: Saved[] }
    expect(backup.sentences).toEqual(records)

    const other = await openDevice(browser)
    await openData(other)
    await chooseBackup(other, backup)
    await expect(other.getByText('句子和文章的练习会多 2 条记录')).toBeVisible()
    await other.getByRole('button', { name: '取消' }).click()
    await merge(other, backup)
    expect(await readRecords(other)).toEqual(records)

    await undoButton(other).click()
    await expect(other.getByText('已恢复到合并之前')).toBeVisible()
    expect(await readRecords(other)).toEqual([])
    for (let time = 0; time < 2; time++) {
      await merge(other, backup)
      expect(await readRecords(other)).toEqual(records)
    }
  })

  test('the own records stay, and the review counts both', async ({ page }) => {
    await open(page)
    await type(page, FIRST)
    await expect.poll(async () => (await readRecords(page)).length).toBe(1)
    const [own] = await readRecords(page)
    await page.goto('/')
    await openData(page)
    const backup = await saveBackup(page)
    await merge(page, {
      ...backup,
      sentences: [
        { ...own, word: 'changed' },
        sentence('0a'),
        sentence('zz', { word: 'explosive' }),
        sentence('zz', { word: 'explosive' }),
      ],
    } as BackupFile)
    const records = await readRecords(page)
    expect(records.map(({ id }) => id).sort()).toEqual(['0a', own.id, 'zz'].sort())
    expect(records.find(({ id }) => id === own.id)).toEqual(own)
    await page.evaluate(() => localStorage.removeItem('sentenceSessions'))
    await page.goto('/sentences')
    await expect(page.getByText('复习')).toHaveCount(2)
    await expect(current(page)).toHaveAttribute('data-mode', 'translation')
  })

  test('keys come along with a backup, and broken ones are left out without the record', async ({ page }) => {
    await page.goto('/')
    await openData(page)
    const backup = await saveBackup(page)
    const keys = [{ word: 'cancel', timing: [100, 90, 80, 120, 95], mistakes: { 2: ['m'] } }]
    await merge(page, {
      ...backup,
      sentences: [
        sentence('0a', { keys }),
        sentence('0b', { keys: 'none' }),
        sentence('0c', { keys: [{ word: 'cancel', timing: ['fast'] }] }),
        sentence('0d', { keys: [{ word: 'cancel', timing: [], mistakes: { 0: 'x' } }] }),
      ],
    } as BackupFile)
    const records = await readRecords(page)
    expect(records.map(({ id, keys }) => [id, keys])).toEqual([
      ['0a', keys],
      ['0b', undefined],
      ['0c', undefined],
      ['0d', undefined],
    ])
  })

  test('a broken sentence is found before the merge, and an old backup has none', async ({ page }) => {
    await page.goto('/')
    await openData(page)
    const backup = await saveBackup(page)
    const broken = [{ id: 5 }, { mode: 'other' }, { mistakes: [{ word: 1, count: 1 }] }, { timeStamp: 'now' }, { mistakes: null }]
    for (const part of broken) {
      await chooseBackup(page, { ...backup, sentences: [sentence('a'), sentence('b', part)] } as BackupFile)
      await expect(page.getByRole('alert')).toBeVisible()
    }
    await chooseBackup(page, { ...backup, sentences: undefined } as BackupFile)
    await expect(page.getByRole('button', { name: '合并', exact: true })).toBeVisible()
  })
})

test.describe('beside the words', () => {
  test('the words stay the first page, and nothing about them changes', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText('按任意键开始')).toBeVisible()
    const start = Date.now()
    await page.keyboard.press('a')
    await type(page, 'cancelexpl', 30)
    const readWordState = async () => {
      const keys = ['currentDict', 'currentChapter', 'chapterProgress', 'dictPlaces', 'reviewModeInfo']
      const { chapterProgress, ...others } = await page.evaluate(
        (keys) => Object.fromEntries(keys.map((key) => [key, JSON.parse(localStorage.getItem(key) ?? 'null')])),
        keys,
      )
      const { time, ...stats } = chapterProgress.stats
      return { time, others: { ...others, chapterProgress: { ...chapterProgress, stats } } }
    }
    // It is saved once more when the record of the first word is in the database.
    await expect.poll(async () => (await readWordState()).others.chapterProgress.stats.wordRecordIds).toHaveLength(1)
    const before = await readWordState()

    await page.getByRole('link', { name: '句子' }).click()
    await expect(current(page)).toBeVisible()
    const typingTime = Math.ceil((Date.now() - start) / 1000)
    await type(page, `${FIRST} `)
    await page.getByRole('link', { name: 'CET-4' }).click()
    await page.getByRole('searchbox').fill('CET-6')
    await page.getByRole('button', { name: /CET-6/ }).first().click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /开始|继续/ })
      .click()
    await expect(page).toHaveURL(/\/sentences$/)
    await expect(page.getByRole('link', { name: 'CET-6' })).toBeVisible()
    await expect(current(page)).toBeVisible()

    const after = await readWordState()
    expect(after.others).toEqual(before.others)
    // Leaving the practice saves the time on the word that was begun. The time with the sentences is not a part of it.
    expect(after.time).toBeGreaterThanOrEqual(before.time)
    expect(after.time).toBeLessThanOrEqual(before.time + typingTime)
    await page.goto('/')
    await expect(page.getByRole('link', { name: 'CET-4' })).toBeVisible()
    await expect(page.getByText('按任意键继续')).toBeVisible()
  })

  test('a chapter from the gallery opens its sentences', async ({ page }) => {
    await open(page)
    await page.getByRole('link', { name: 'CET-4' }).click()
    await page.getByRole('searchbox').fill('CET-4')
    await page.getByRole('button', { name: /CET-4/ }).first().click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /第 3 章/ })
      .click()
    await expect(page.getByText('第 5 组')).toBeVisible()
    expect(await readSentence(page)).toBe(SENTENCES[40])
    expect(await page.evaluate(() => localStorage.getItem('currentChapter'))).toBe('0')

    // Another way to type does not lead back to the chapter.
    await page.getByRole('button', { name: '第 5 组' }).click()
    await page.getByRole('option', { name: /第 6 组/ }).click()
    await expect.poll(() => readSentence(page)).toBe(SENTENCES[50])
    await page.getByRole('button', { name: /^提示：/ }).click()
    await page.getByRole('menuitemradio', { name: /^听写/ }).click()
    await expect(page.getByRole('button', { name: '提示：听写' })).toBeVisible()
    await page.waitForTimeout(500)
    await expect(page.getByRole('button', { name: '第 6 组' })).toBeVisible()
  })

  test('the first group is the one of the current chapter', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('currentChapter', '4'))
    await open(page)
    expect(await readSentence(page)).toBe(SENTENCES[80])
  })

  test('a dictionary of another language says that only English sentences can be typed', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('currentDict', '"japanese001"'))
    await page.goto('/sentences')
    await expect(page.getByText('打句子暂时只支持英语词典')).toBeVisible()
    await page.getByRole('button', { name: '打 CET-4 的例句' }).click()
    await expect.poll(() => readSentence(page)).toBe(FIRST)
  })

  test('the page works in English', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('interfaceLanguage', 'en'))
    await open(page)
    await expect(page.getByRole('link', { name: 'Sentences' })).toBeVisible()
    await expect(page.getByText('Group 1')).toBeVisible()
  })
})
