import { type Page, expect, readWord, test, typeMistake } from './setup'

const WORDS = ['grün', 'Straße', 'Menü', 'Mann', 'säen', 'hören'].map((name) => ({ name, trans: [`释义 ${name}`] }))

/** Opens a German dictionary with these words, and starts. */
async function open(page: Page, isFromMemory = false) {
  await page.route('**/dicts/NewGenerationCollegeGerman1.json*', (route) => route.fulfill({ json: WORDS }))
  await page.addInitScript((isOpen) => {
    localStorage.setItem('currentDict', JSON.stringify('NewGenerationCollegeGerman1'))
    localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen, type: 'hideAll', openBy: 'user' }))
  }, isFromMemory)
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe(isFromMemory ? '____' : 'grün')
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
