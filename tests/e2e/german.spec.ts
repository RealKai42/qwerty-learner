import { type Page, expect, readWord, test, typeMistake } from './setup'

const WORDS = ['grün', 'Straße', 'Menü', 'Mann', 'säen', 'hören'].map((name) => ({ name, trans: [`释义 ${name}`] }))

/** Opens a German dictionary with these words, and starts. */
async function open(page: Page, isFromMemory = false, words = WORDS) {
  await page.route('**/dicts/NewGenerationCollegeGerman1.json*', (route) => route.fulfill({ json: words }))
  await page.addInitScript((isOpen) => {
    localStorage.setItem('currentDict', JSON.stringify('NewGenerationCollegeGerman1'))
    localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen, type: 'hideAll', openBy: 'user' }))
  }, isFromMemory)
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe(isFromMemory ? words[0].name.replace(/./g, '_') : words[0].name)
  await page.keyboard.press('Enter')
}

const word = (page: Page, text: string) => expect.poll(() => readWord(page), { timeout: 3000 }).toBe(text)
const mistakes = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const request = indexedDB.open('RecordDB')
        request.onsuccess = () => {
          const all = request.result.transaction('wordRecords').objectStore('wordRecords').getAll()
          all.onsuccess = () => resolve(all.result.reduce((sum: number, { wrongCount }: { wrongCount: number }) => sum + wrongCount, 0))
        }
      }),
  )

/** A letter that has a key on the keyboard of the user. The usual way to type it in a test sends no key. */
const pressLetter = (page: Page, key: string, options: KeyboardEventInit = {}) =>
  page.evaluate((init) => void window.dispatchEvent(new KeyboardEvent('keydown', init)), { key, ...options })

test('German words can be typed on a usual keyboard', async ({ page }) => {
  await open(page)
  await page.keyboard.type('gruen')
  await word(page, 'Straße')
  await page.keyboard.type('Strasse')
  await word(page, 'Menü')
  // The e comes after the word is already done, and is not a mistake in the next one.
  await page.keyboard.type('Menue')
  await word(page, 'Mann')
  await page.keyboard.type('Mann')
  await word(page, 'säen')
  await page.keyboard.type('saen')
  await word(page, 'hören')
  expect(await mistakes(page)).toBe(0)
})

test('letters from a German keyboard and from Option+S count too', async ({ page }) => {
  await open(page)
  await page.keyboard.type('gr')
  await pressLetter(page, 'ü', { code: 'BracketLeft' })
  await page.keyboard.type('n')
  await word(page, 'Straße')
  await page.keyboard.type('Stra')
  await pressLetter(page, 'ß', { code: 'KeyS', altKey: true })
  await page.keyboard.type('e')
  await word(page, 'Menü')
  // AltGr of the international keyboard on Windows.
  await page.keyboard.type('Men')
  await pressLetter(page, 'ü', { code: 'KeyY', altKey: true, ctrlKey: true })
  await word(page, 'Mann')
  expect(await mistakes(page)).toBe(0)
})

test('a wrong letter is still a mistake, also half way through ß', async ({ page }) => {
  await open(page)
  await page.keyboard.type('gr')
  await typeMistake(page, 'o')
  await page.keyboard.type('grun')
  await word(page, 'Straße')
  await page.keyboard.type('Stras')
  await typeMistake(page, 'e')
  await page.keyboard.type('Strasse')
  await word(page, 'Menü')
  expect(await mistakes(page)).toBe(2)
})

test('from memory, an accent that was left out is pointed out and is not a mistake', async ({ page }) => {
  await open(page, true)
  await page.keyboard.type('grun')
  await expect(page.getByText('注意 ü')).toBeVisible()
  expect(await readWord(page)).toBe('grün')
  await word(page, '______')
  await expect(page.getByText('注意 ü')).toBeHidden()
  await page.keyboard.type('Strasse')
  await word(page, '____')
  await page.keyboard.type('Men')
  await pressLetter(page, 'ü', { code: 'BracketLeft' })
  await word(page, '____')
  await page.keyboard.type('Mann')
  await word(page, '____')
  // Whoever writes the e as well knows the accent.
  await page.keyboard.type('saeen')
  await word(page, '_____')
  expect(await mistakes(page)).toBe(0)
})

test('from memory, the whole of ue at the end of a word is not pointed out', async ({ page }) => {
  const words = ['Menü', 'Straße'].map((name) => ({ name, trans: [`释义 ${name}`] }))
  await open(page, true, words)
  await page.keyboard.type('Menue')
  expect(await page.getByText('注意 ü').count()).toBe(0)
  await word(page, '______')
  expect(await mistakes(page)).toBe(0)
})

test('when mistakes stay, Backspace takes back a wrong space in the middle of ß', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('errorHandleConfig', JSON.stringify({ type: 'continue' })))
  await open(page)
  await page.keyboard.type('gruen')
  await word(page, 'Straße')
  await page.keyboard.type('Stras')
  await page.keyboard.press('Space')
  await page.keyboard.press('Backspace')
  await page.keyboard.type('sse')
  await word(page, 'Menü')
})

/** A computer with a voice for each of these languages, and a dictionary service that has no sound for any word. */
async function useVoices(page: Page, ...languages: string[]) {
  await page.route('https://dict.youdao.com/**', (route) => route.fulfill({ status: 500 }))
  await page.addInitScript((langs) => {
    const spoken: string[] = []
    Object.assign(window, { __spoken: spoken })
    const synth: SpeechSynthesis = Object.getPrototypeOf(window.speechSynthesis)
    synth.getVoices = () => langs.map((lang) => ({ name: lang, lang, voiceURI: lang, localService: true, default: false }))
    Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', { writable: true, value: null })
    synth.speak = (utterance) => {
      if (utterance.text.trim() === '') return
      spoken.push(`${utterance.voice?.lang} ${utterance.text}`)
      setTimeout(() => utterance.onstart?.({} as SpeechSynthesisEvent), 10)
      setTimeout(() => utterance.onend?.({} as SpeechSynthesisEvent), 60)
    }
  }, languages)
}
const spoken = (page: Page) => page.evaluate(() => (window as Window & { __spoken?: string[] }).__spoken)

test('a word that the dictionary service cannot read is read by the voice of the system', async ({ page }) => {
  await useVoices(page, 'zh-CN', 'de-DE')
  await open(page)
  await expect.poll(() => spoken(page)).toEqual(['de-DE grün'])
  await page.keyboard.type('gruen')
  await expect.poll(() => spoken(page)).toEqual(['de-DE grün', 'de-DE Straße'])
  await page.getByRole('button', { name: '播放发音' }).first().click()
  await expect.poll(() => spoken(page)).toEqual(['de-DE grün', 'de-DE Straße', 'de-DE Straße'])
})

test('without a German voice, no other voice reads the word', async ({ page }) => {
  await useVoices(page, 'zh-CN', 'en-US')
  await open(page)
  await page.keyboard.type('gruen')
  await word(page, 'Straße')
  await expect(page.locator('[aria-label*="发音"], [title*="发音"]').first()).toBeVisible()
  expect(await spoken(page)).toEqual([])
})

test('a word that the voice is reading becomes quiet when another one is asked for', async ({ page }) => {
  await useVoices(page, 'de-DE')
  await page.addInitScript(() => {
    const ends = new Set<SpeechSynthesisUtterance>()
    const synth: SpeechSynthesis = Object.getPrototypeOf(window.speechSynthesis)
    synth.speak = (utterance) => {
      ends.add(utterance)
      setTimeout(() => ends.has(utterance) && utterance.onstart?.({} as SpeechSynthesisEvent), 10)
      setTimeout(() => ends.delete(utterance) && utterance.onend?.({} as SpeechSynthesisEvent), 1500)
    }
    synth.cancel = () => {
      const cut = Array.from(ends)
      ends.clear()
      cut.forEach((utterance) => setTimeout(() => utterance.onerror?.({ error: 'interrupted' } as SpeechSynthesisErrorEvent), 0))
    }
  })
  await open(page)
  await page.keyboard.type('g')
  await page
    .getByRole('button', { name: /词表|单词列表/ })
    .first()
    .click()
  const icons = page.getByRole('dialog').getByRole('button', { name: /发音$/ })
  /** The waves of the icon come and go while the word is read. */
  const isMoving = (index: number) =>
    icons.nth(index).evaluate(async (icon) => {
      const looks = new Set<string>()
      for (let i = 0; i < 12; i++) {
        looks.add(icon.innerHTML)
        await new Promise((resolve) => setTimeout(resolve, 80))
      }
      return looks.size > 1
    })
  await icons.nth(1).click()
  await expect.poll(() => isMoving(1)).toBe(true)
  await icons.nth(1).click()
  await icons.nth(2).click()
  expect(await isMoving(2)).toBe(true)
  expect(await isMoving(1)).toBe(false)
  await expect.poll(() => isMoving(2)).toBe(false)
})

test('the lists of words use the voice too, and a missing word is asked for only once', async ({ page }) => {
  await useVoices(page, 'de-DE')
  // What the page asks for, not the requests: after an error, Safari tries the same address with another player by itself.
  await page.addInitScript(() => {
    const asked: string[] = []
    Object.assign(window, { __asked: asked })
    const { load } = HTMLMediaElement.prototype
    HTMLMediaElement.prototype.load = function () {
      if (this.src.includes('youdao')) asked.push(new URL(this.src).searchParams.get('audio') ?? '')
      load.call(this)
    }
  })
  await open(page)
  await expect.poll(() => spoken(page)).toEqual(['de-DE grün'])
  await page.keyboard.type('gruen')
  await word(page, 'Straße')
  await expect.poll(() => spoken(page)).toEqual(['de-DE grün', 'de-DE Straße'])
  const asked = await page.evaluate(() => (window as Window & { __asked?: string[] }).__asked)
  expect(asked?.filter((name) => name === 'Straße')).toHaveLength(1)
  await page.getByRole('button', { name: '加入生词本' }).click()
  await expect(page.getByRole('button', { name: '移出生词本' })).toBeVisible()
  await page.goto('/word-book')
  await page.getByRole('button', { name: /发音/ }).first().click()
  await expect.poll(() => spoken(page)).toEqual(['de-DE Straße'])
})

/** A dictionary service with these sounds only. */
async function serveSounds(page: Page, names: string[]) {
  const asked: string[] = []
  await page.route('https://dict.youdao.com/**', (route) => {
    const name = new URL(route.request().url()).searchParams.get('audio') ?? ''
    asked.push(name)
    return names.includes(name)
      ? route.fulfill({ path: 'public/sounds/correct.wav', contentType: 'audio/wav' })
      : route.fulfill({ status: 500 })
  })
  return asked
}
const played = (page: Page) => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays)
const NOUNS = ['der Tisch', 'die Lampe', 'das Haus', 'der Stuhl'].map((name) => ({ name, trans: [`释义 ${name}`] }))

test('without a German voice, a noun is read without its article when the service does not have both', async ({ page }) => {
  await page.addInitScript(() => {
    const synth: SpeechSynthesis = Object.getPrototypeOf(window.speechSynthesis)
    synth.getVoices = () => [{ name: 'en', lang: 'en-US', voiceURI: 'en', localService: true, default: true }]
  })
  const asked = await serveSounds(page, ['Tisch', 'die Lampe', 'Haus'])
  await open(page, false, NOUNS)
  await expect.poll(() => played(page)).toEqual(['Tisch'])
  // The next word has loaded in the meantime.
  await expect.poll(() => asked).toContain('die Lampe')
  await page.keyboard.type('der Tisch')
  await expect.poll(() => played(page)).toEqual(['Tisch', 'die Lampe'])
  await expect.poll(() => asked).toContain('Haus')
  await page.keyboard.type('die Lampe')
  await expect.poll(() => played(page)).toEqual(['Tisch', 'die Lampe', 'Haus'])
  expect(asked.filter((name) => name === 'Haus')).toHaveLength(1)
  // Most of the words would have no sound at all.
  await expect(page.getByRole('button', { name: /^听写/ })).toHaveCount(0)
})

test('a German voice reads the whole noun, and the noun alone comes only when the voice fails', async ({ page }) => {
  await useVoices(page, 'de-DE')
  await serveSounds(page, ['Tisch', 'Lampe'])
  await open(page, false, NOUNS)
  await expect.poll(() => spoken(page)).toEqual(['de-DE der Tisch'])
  await expect(page.getByRole('button', { name: /^听写/ })).toBeVisible()
  await page.evaluate(() => {
    const synth: SpeechSynthesis = Object.getPrototypeOf(window.speechSynthesis)
    synth.speak = (utterance) => void setTimeout(() => utterance.onerror?.({ error: 'synthesis-failed' } as SpeechSynthesisErrorEvent), 10)
  })
  await page.keyboard.type('der Tisch')
  await word(page, 'die Lampe')
  await expect.poll(() => played(page)).toEqual(['Lampe'])
})

test('the first ß on show says how it is typed, until it has been typed once', async ({ page }) => {
  const words = ['Straße', 'Fuß', 'grün', 'schön'].map((name) => ({ name, trans: [`释义 ${name}`] }))
  await open(page, false, words)
  await expect(page.getByText('ß 可以打 ss')).toBeVisible()
  await page.keyboard.type('Stras')
  await expect(page.getByText('ß 可以打 ss')).toBeVisible()
  await page.keyboard.type('se')
  await word(page, 'Fuß')
  await expect(page.getByText('ß 可以打 ss')).toBeHidden()
  await page.keyboard.type('Fuss')
  await word(page, 'grün')
  // An umlaut speaks for itself, unless somebody looks for its key.
  await expect(page.getByText(/可以打/)).toBeHidden()
  await page.keyboard.type('gr')
  await typeMistake(page, 'y')
  await expect(page.getByText('ü 可以打 u')).toBeVisible()
  await page.keyboard.type('grun')
  await word(page, 'schön')
  await expect(page.getByText(/可以打/)).toBeHidden()
  await page.reload()
  await word(page, 'schön')
  expect(await page.evaluate(() => localStorage.getItem('knownLetterKeys'))).toBe('["ß","ü"]')
})

test('from memory, no tip gives a letter away', async ({ page }) => {
  await open(page, true, [{ name: 'Straße', trans: ['街'] }, ...WORDS])
  await page.keyboard.type('Stra')
  await typeMistake(page, 'x')
  await expect(page.getByText(/可以打/)).toBeHidden()
})
