import { type Page, expect, readWord, test } from './setup'
import { readFileSync } from 'node:fs'

const cet4: { name: string }[] = JSON.parse(readFileSync('public/dicts/CET4_T.json', 'utf-8'))

async function setStorage(page: Page, values: Record<string, unknown>) {
  await page.addInitScript((entries) => {
    Object.entries(entries).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value)))
  }, values)
}

async function start(page: Page, firstWord: string) {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe(firstWord)
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
}

const type = (page: Page, text: string) => page.keyboard.type(text, { delay: 60 })

const wrongLetters = (page: Page) => page.locator('span.font-mono.text-red-600')

test.describe('keeping the input after a mistake', () => {
  test('waits until the mistake is corrected', async ({ page }) => {
    await setStorage(page, { errorHandleConfig: { type: 'continue' } })
    await start(page, 'cancel')

    await type(page, 'cxncel')
    await expect(wrongLetters(page)).toHaveCount(1)
    await page.waitForTimeout(500)
    expect(await readWord(page)).toBe('cancel')
    await expect(page.getByText('按退格键修改')).toBeVisible()

    for (let i = 0; i < 5; i += 1) await page.keyboard.press('Backspace')
    await expect(wrongLetters(page)).toHaveCount(0)
    await expect(page.getByText('按退格键修改')).toBeHidden()
    await type(page, 'ancel')
    await expect.poll(() => readWord(page)).toBe('explosive')
  })

  test('is off by default, and Backspace does nothing', async ({ page }) => {
    await start(page, 'cancel')
    await type(page, 'can')
    await page.keyboard.press('Backspace')
    await type(page, 'cel')
    await expect.poll(() => readWord(page)).toBe('explosive')
  })
})

test.describe('pause after a word', () => {
  test('shows the finished word before the next one', async ({ page }) => {
    await setStorage(page, { wordCompletionPauseConfig: { isOpen: true, duration: 2000, isOpenPronunciation: true } })
    await start(page, 'cancel')
    await type(page, 'cancel')
    await page.waitForTimeout(800)
    expect(await readWord(page)).toBe('cancel')
    await expect.poll(() => readWord(page)).toBe('explosive')
  })

  test('works without the pronunciation, and Space skips it', async ({ page }) => {
    await setStorage(page, {
      wordCompletionPauseConfig: { isOpen: true, duration: 60_000, isOpenPronunciation: true },
      pronunciation: { isOpen: false, volume: 1, type: 'us', name: '美音', isLoop: false, isTransRead: false, transVolume: 1, rate: 1 },
    })
    await start(page, 'cancel')
    await type(page, 'cancel')
    await page.waitForTimeout(300)
    expect(await readWord(page)).toBe('cancel')
    await page.keyboard.press('Space')
    await expect.poll(() => readWord(page)).toBe('explosive')
    await type(page, 'e')
    await expect(wrongLetters(page)).toHaveCount(0)
  })

  test('does not count a late Space as a mistake', async ({ page }) => {
    await setStorage(page, { wordCompletionPauseConfig: { isOpen: true, duration: 500, isOpenPronunciation: false } })
    await start(page, 'cancel')
    await type(page, 'cancel')
    await expect.poll(() => readWord(page)).toBe('explosive')
    await page.keyboard.press('Space')
    await type(page, 'e')
    await expect(page.locator('span.font-mono.text-green-600')).toHaveCount(1)
    await expect(wrongLetters(page)).toHaveCount(0)
  })

  test('keeps the finished word while practice is paused, without counting the time', async ({ page }) => {
    await setStorage(page, { wordCompletionPauseConfig: { isOpen: true, duration: 2500, isOpenPronunciation: false } })
    await start(page, 'cancel')
    await type(page, 'cancel')
    const time = page.getByText(/^\d+:\d\d$/)
    const shown = await time.textContent()
    await page.waitForTimeout(1500)
    await expect(time).toHaveText(shown ?? '')

    await page.keyboard.press('Enter')
    await page.waitForTimeout(3000)
    expect(await readWord(page)).toBe('cancel')
    await page.keyboard.press('Enter')
    await expect.poll(() => readWord(page)).toBe('explosive')
  })
})

test.describe('progress in the chapter', () => {
  test('continues from the last word after a refresh', async ({ page }) => {
    await start(page, 'cancel')
    await type(page, 'cancel')
    await expect.poll(() => readWord(page)).toBe('explosive')

    await page.reload()
    await expect.poll(() => readWord(page)).toBe('explosive')
    await expect(page.getByText('按任意键继续')).toBeVisible()
  })

  test('keeps the order of a shuffled chapter', async ({ page }) => {
    await setStorage(page, { randomConfig: { isOpen: true } })
    await page.goto('/')
    await expect.poll(() => readWord(page)).not.toBe('')
    await page.keyboard.press('Enter')
    await expect(page.getByText(/按任意键/)).toBeHidden()

    const first = await readWord(page)
    await type(page, first)
    await expect.poll(() => readWord(page)).not.toBe(first)
    const second = await readWord(page)

    await page.reload()
    await expect.poll(() => readWord(page)).toBe(second)
    await page.keyboard.press('Control+Shift+ArrowLeft')
    await expect.poll(() => readWord(page)).toBe(first)
  })

  test('starts another chapter from its first word', async ({ page }) => {
    await start(page, 'cancel')
    await type(page, 'cancel')
    await expect.poll(() => readWord(page)).toBe('explosive')

    await page.getByRole('button', { name: '第 1 章' }).click()
    await page.getByRole('option', { name: '第 2 章' }).click()
    await expect(page.getByRole('button', { name: '第 2 章' })).toBeVisible()
    await expect.poll(() => readWord(page)).toBe(cet4[20].name)
  })
  test('keeps the results after a refresh', async ({ page }) => {
    await start(page, 'cancel')
    await type(page, 'x')
    await page.waitForTimeout(400)
    await type(page, 'cancel')
    await expect.poll(() => readWord(page)).toBe('explosive')

    await page.reload()
    await expect.poll(() => readWord(page)).toBe('explosive')
    await skipToResults(page, 19)
    await expect(page.getByText('只错了 1 个单词')).toBeVisible()
    await expect(results(page).getByText('86%')).toBeVisible()
  })
})

async function skipToResults(page: Page, count: number) {
  for (let i = 0; i < count; i += 1) await page.keyboard.press('Control+Shift+ArrowRight')
  await expect(results(page)).toBeVisible()
}

const results = (page: Page) => page.locator('section[aria-label="练习结果"]')

test.describe('keys on the results', () => {
  test('a Space meant for the last word does not restart the chapter', async ({ page }) => {
    await start(page, 'cancel')
    await skipToResults(page, 20)
    await page.keyboard.press('Space')
    await page.waitForTimeout(700)
    await expect(results(page)).toBeVisible()
    await page.keyboard.press('Space')
    await expect(results(page)).toBeHidden()
  })

  test('Enter opens the dictionaries after the last chapter', async ({ page }) => {
    await setStorage(page, { currentChapter: Math.ceil(cet4.length / 20) - 1 })
    await page.goto('/')
    await expect.poll(() => readWord(page)).not.toBe('')
    await page.keyboard.press('Enter')
    await expect(page.getByText(/按任意键/)).toBeHidden()
    await skipToResults(page, cet4.length % 20 || 20)
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/gallery/)
  })

  test('Space and Enter stay in a dialog above the results', async ({ page }) => {
    await start(page, 'cancel')
    await skipToResults(page, 20)
    await page.waitForTimeout(700)
    await results(page).getByRole('button', { name: '支持我们' }).click()
    await expect(page.getByRole('heading', { name: '为小镇添一盏灯' })).toBeVisible()
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await page.keyboard.press('Space')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(300)
    await expect(results(page)).toBeAttached()
  })
})

test.describe('letters that an English keyboard cannot type', () => {
  async function openCafe(page: Page, settings: Record<string, unknown> = {}) {
    await setStorage(page, { currentDict: 'waiyan8', currentChapter: 12, ...settings })
    await page.route('**/dicts/WaiYanSheGaoZhong_2_T.json', async (route) => {
      const words = JSON.parse(readFileSync('public/dicts/WaiYanSheGaoZhong_2_T.json', 'utf-8')) as { name: string }[]
      const cafe = words.filter((word) => word.name === 'café')
      await route.fulfill({ json: [...words.slice(0, 240), ...cafe, ...words.slice(240)] })
    })
  }

  for (const [name, typed] of [
    ['a plain letter', 'cafe'],
    ['the accented letter', 'café'],
  ]) {
    test(`café accepts ${name}`, async ({ page }) => {
      await openCafe(page)
      await start(page, 'café')
      await type(page, typed.slice(0, 3))
      // Playwright has no key for é, so its keydown is sent by hand.
      await page.evaluate((key) => window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })), typed[3])
      await expect.poll(() => readWord(page)).not.toBe('café')
      await expect(wrongLetters(page)).toHaveCount(0)
    })
  }

  for (const [type, shown] of [
    ['hideVowel', 'c_f_'],
    ['hideConsonant', '_a_é'],
  ]) {
    test(`dictation with ${type} treats é as a vowel`, async ({ page }) => {
      await openCafe(page, { wordDictationConfig: { isOpen: true, type, openBy: 'user' } })
      await start(page, shown)
    })
  }
})

test('Backspace never leaves the practice', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  await page.evaluate(() => {
    const target = window as Window & { __prevented?: boolean }
    // Runs after the listener of the page.
    window.addEventListener('keydown', (event) => setTimeout(() => (target.__prevented = event.defaultPrevented)))
  })
  await page.keyboard.press('Backspace')
  await expect.poll(() => page.evaluate(() => (window as Window & { __prevented?: boolean }).__prevented)).toBe(true)
  await expect.poll(() => readWord(page)).toBe('cancel')
})

test.describe('part of speech in CET-4', () => {
  test('every meaning has one, also in the built-in first chapter', async ({ page }) => {
    const words: { name: string; trans: string[] }[] = JSON.parse(readFileSync('public/dicts/CET4_T.json', 'utf-8'))
    expect(words.filter(({ trans }) => !trans.every((meaning) => /^[a-z]+\.( & [a-z]+\.)* \S/.test(meaning)))).toEqual([])

    // On show without the space that the files have after Chinese punctuation.
    const shown = (trans: string[]) => trans.map((meaning) => meaning.replace(/\s*([，；。、：？！])\s*/g, '$1')).join('；')
    await start(page, 'cancel')
    await expect(page.getByText(shown(words[0].trans), { exact: true }).first()).toBeVisible()
    await type(page, 'cancel')
    await expect.poll(() => readWord(page)).toBe('explosive')
    await expect(page.getByText(shown(words[1].trans), { exact: true }).first()).toBeVisible()
  })

  test('is not read aloud with the meaning', async ({ page }) => {
    await page.addInitScript(() => {
      const spoken: string[] = []
      ;(window as Window & { __spoken?: string[] }).__spoken = spoken
      window.speechSynthesis.getVoices = () => [{ lang: 'zh-CN' } as SpeechSynthesisVoice]
      // A made-up voice cannot be assigned to a real utterance.
      window.SpeechSynthesisUtterance = class extends EventTarget {
        constructor(public text: string) {
          super()
        }
      } as unknown as typeof SpeechSynthesisUtterance
      window.speechSynthesis.speak = (utterance) => void spoken.push(utterance.text)
      const pronunciation = JSON.parse(localStorage.getItem('pronunciation') ?? '{}')
      localStorage.setItem('pronunciation', JSON.stringify({ ...pronunciation, isTransRead: true }))
    })
    await start(page, 'cancel')
    await type(page, 'cancel')
    await expect.poll(() => readWord(page)).toBe('explosive')
    await page.getByText('adj. 爆炸的；极易引起争论的；n. 炸药', { exact: true }).locator('..').getByRole('button').click()
    const spoken = () => page.evaluate(() => (window as Window & { __spoken?: string[] }).__spoken?.at(-1))
    await expect.poll(spoken).toBe('爆炸的；极易引起争论的；炸药')
  })
})

test.describe('capital letters', () => {
  test('count as the same letter, unless the user wants them told apart', async ({ page }) => {
    await start(page, 'cancel')
    await type(page, 'CanCEL')
    await expect.poll(() => readWord(page)).toBe('explosive')
  })

  test('are a mistake for a small letter when the user wants them told apart', async ({ page }) => {
    await setStorage(page, { isIgnoreCase: false })
    await start(page, 'cancel')
    await type(page, 'C')
    await expect(wrongLetters(page)).toHaveCount(1)
    await page.waitForTimeout(500)
    await type(page, 'cancel')
    await expect.poll(() => readWord(page)).toBe('explosive')
  })
})

test('a curly quote types an apostrophe', async ({ page }) => {
  await setStorage(page, { currentDict: 'cet6' })
  await page.route('**/dicts/CET6_T.json', (route) =>
    route.fulfill({ json: ["don't", "it's", 'remote'].map((name) => ({ name, trans: ['释义'], usphone: '', ukphone: '' })) }),
  )
  await start(page, "don't")
  // A Mac with smart quotes gives these keys.
  const press = (key: string) =>
    page.evaluate((key) => window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })), key)
  await type(page, 'don')
  await press('\u2019')
  await type(page, 't')
  await expect.poll(() => readWord(page)).toBe("it's")
  await type(page, 'it')
  await press('\u2018')
  await type(page, 's')
  await expect.poll(() => readWord(page)).toBe('remote')
  await expect(wrongLetters(page)).toHaveCount(0)
})
