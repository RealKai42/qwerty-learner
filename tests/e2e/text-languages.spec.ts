import { type Page, expect, test, typeMistake } from './setup'
import { HANGUL_KEYS } from '@/utils/hangul'
import { devices } from '@playwright/test'

const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 13']
const phone = { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }

const GERMAN = {
  id: 'chapter:NewGenerationCollegeGerman1:0:de-strasse',
  title: 'Die Straße',
  titleZh: '街道',
  language: 'de',
  forms: { straße: ['die Straße', '街道'], grün: ['grün', '绿色的'] },
  text: [
    [
      { en: 'Die Straße ist grün.', zh: '街道是绿色的。' },
      { en: '"Ja, Jörg!"', zh: '“是啊，约尔格！”' },
    ],
  ],
}
const KOREAN = {
  id: 'chapter:yonsei-korean-1:0:ko-name',
  title: '이름',
  titleZh: '名字',
  language: 'ko',
  forms: { 이름은: ['이름', '名字'] },
  text: [
    [
      { en: '제 이름은 수미예요.', zh: '我叫秀美。' },
      { en: '네, 또 봐요!', zh: '好，再见！' },
    ],
  ],
}

async function open(page: Page, text: typeof GERMAN | typeof KOREAN, mode = 'copy') {
  await page.route('**/chapter-texts/text-*', (route) => route.fulfill({ json: text }))
  await page.addInitScript((mode) => localStorage.setItem('articleConfig', JSON.stringify({ mode, isTranslationShown: true })), mode)
  await page.goto(`/articles?id=${encodeURIComponent(text.id)}`)
}
const sentence = (page: Page) => page.locator('[data-testid="sentence"][aria-current]')
const right = (page: Page) => sentence(page).locator('[data-state="right"]')
const typed = async (page: Page) => (await right(page).allTextContents()).join('')
const nextKey = (page: Page) => page.getByTestId('letter-keyboard').locator('[data-next]')

/** Has only these voices, and keeps what they read. */
async function useVoices(page: Page, ...languages: string[]) {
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

test('a German text is typed on a usual keyboard, and is read by a German voice', async ({ page }) => {
  await useVoices(page, 'en-US', 'de-DE')
  await open(page, GERMAN)
  await expect(sentence(page).locator('[lang="de"]')).toHaveText('Die Straße ist grün.')
  await page.keyboard.type('die stras')
  await expect(sentence(page).locator('[data-state="half"]')).toHaveText('ß')
  await expect.poll(() => spoken(page)).toEqual(['de-DE Die Straße ist grün.'])
  await page.keyboard.type('se ist gruen ')
  await expect(sentence(page)).toContainText('"Ja, Jörg!"')
  await page.keyboard.type('ja jorg ')
  await expect(page.getByRole('region', { name: '练习结果' })).toContainText('100%')
})

test('a German word that was wrong is shown with the meaning of the dictionary', async ({ page }) => {
  await open(page, GERMAN)
  await expect(sentence(page)).toContainText('Die Straße')
  await page.keyboard.type('die str')
  await typeMistake(page, 'x')
  await page.waitForTimeout(400)
  await page.keyboard.type('strasse ist gruen ja jorg ', { delay: 20 })
  const results = page.getByRole('region', { name: '练习结果' })
  await expect(results.locator('[lang="de"]')).toHaveText('Straße')
  await expect(results).toContainText('die Straße：街道')
})

test('a German word that is not in the text is not explained as an English one', async ({ browser }) => {
  for (const options of [{}, phone]) {
    const context = await browser.newContext({ ...options, locale: 'zh-CN' })
    const page = await context.newPage()
    const asked: string[] = []
    page.on('request', (request) => request.url().includes('/meanings/') && asked.push(request.url()))
    await open(page, GERMAN)
    await expect(page.getByText('Die Straße').or(page.locator('[data-sentence]')).first()).toBeVisible()
    const isPhone = options === phone
    const keys = page.getByRole('region', { name: '键盘' })
    const type = async (letters: string) => {
      if (!isPhone) return page.keyboard.type(letters, { delay: 20 })
      for (const letter of letters.replaceAll(' ', '')) await keys.getByRole('button', { name: letter, exact: true }).tap()
    }
    await type('d')
    await type('x')
    await page.waitForTimeout(1000)
    await type(isPhone ? 'diestrasseistgrun' : 'die strasse ist gruen ')
    await page.waitForTimeout(400)
    await type('ja jorg ')
    if (isPhone) await page.getByRole('button', { name: '看结果' }).tap()
    const results = isPhone ? page.getByTestId('phone-results') : page.getByRole('region', { name: '练习结果' })
    const word = results.getByRole('listitem').filter({ has: page.locator('[lang="de"]', { hasText: /^die$/i }) })
    await expect(word).toContainText('错')
    await page.waitForTimeout(500)
    await expect(word).not.toContainText('死')
    await expect(word.getByRole('button')).toHaveCount(0)
    expect(asked).toEqual([])
    await context.close()
  }
})

test('a Korean text is typed by the places of its letters, and the keyboard shows the next one', async ({ page }) => {
  await useVoices(page, 'en-US', 'ko-KR')
  await open(page, KOREAN)
  await expect(sentence(page).locator('[lang="ko"]')).toHaveText('제 이름은 수미예요.')
  await expect(nextKey(page)).toHaveText('ㅈW')
  await page.keyboard.type('w')
  await expect(nextKey(page)).toHaveText('ㅔP')
  await expect(sentence(page).locator('[data-state="half"]')).toHaveText('제')
  await page.keyboard.type('p')
  await expect.poll(() => typed(page)).toBe('제')
  await expect(nextKey(page)).toHaveText('')
  await page.keyboard.type(' dlfmadms tnald')
  await page.keyboard.press('Shift+KeyP')
  await page.keyboard.type('dy ')
  await expect(sentence(page)).toContainText('네, 또 봐요!')
  await page.keyboard.type('sp ')
  await expect(nextKey(page)).toHaveText('ㄸE')
  await page.keyboard.press('Shift+KeyE')
  await page.keyboard.type('h qhkdy ')
  await expect(page.getByRole('region', { name: '练习结果' })).toContainText('100%')
  expect(await spoken(page)).toContain('ko-KR 제 이름은 수미예요.')
})

test('after a wrong Korean letter that stays, the keyboard shows the rest of the syllable', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sentenceConfig', JSON.stringify({ onMistake: 'continue' })))
  await open(page, KOREAN)
  await expect(sentence(page)).toContainText('이름은')
  await page.keyboard.type('wp dlfm')
  await expect(nextKey(page)).toHaveText('ㅁA')
  await page.keyboard.type('a')
  await expect(nextKey(page)).toHaveText('ㅇD')
  await page.keyboard.type('q')
  await expect(nextKey(page)).toHaveText('ㅡM')
  await page.keyboard.type('m')
  await expect(nextKey(page)).toHaveText('ㄴS')
  await page.keyboard.type('s')
  await expect(nextKey(page)).toHaveText('')
})

test('a hidden Korean text shows the letters that are typed, and its keyboard gives nothing away', async ({ page }) => {
  await open(page, KOREAN, 'translation')
  await expect(sentence(page)).toContainText('我叫秀美。')
  await expect(nextKey(page)).toHaveCount(0)
  await page.keyboard.type('w')
  await expect(sentence(page).locator('[data-state="half"]')).toHaveText('ㅈ')
  await page.keyboard.type('p dl')
  await expect.poll(() => typed(page)).toBe('제이')
})

for (const [text, first, rest] of [
  [GERMAN, 'diestr', 'asseistgrun'],
  [KOREAN, 'wpd', 'lfmadmstnalduepdy'],
] as const) {
  test(`on a phone, the ${text.language} text is typed with the keys on the screen`, async ({ browser }) => {
    const context = await browser.newContext({ ...phone, locale: 'zh-CN' })
    const page = await context.newPage()
    await open(page, text)
    const keys = page.getByRole('region', { name: '键盘' })
    const letters = page.locator('[data-sentence]').first()
    await expect(letters).toHaveAttribute('lang', text.language)
    const press = async (letters: string) => {
      for (const letter of letters)
        await keys.getByRole('button', { name: text === KOREAN ? (HANGUL_KEYS[letter] ?? '') : letter, exact: true }).tap()
    }
    await press(first)
    await expect(letters.locator('[data-state="wrong"]')).toHaveCount(0)
    await expect(letters.locator('[data-state="right"]').first()).toBeVisible()
    if (text === GERMAN) await press(rest)
    await context.close()
  })
}

test('with some words hidden, a short sentence has one', async ({ page }) => {
  await open(page, GERMAN, 'cloze')
  await expect(sentence(page)).toContainText('街道是绿色的')
  await expect(sentence(page).locator('[data-word]:has([data-state="blank"])')).toHaveCount(1)
})
