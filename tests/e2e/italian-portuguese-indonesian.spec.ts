import { type Page, expect, readWord, test, typeMistake } from './setup'
import { devices } from '@playwright/test'

const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 13']
const phone = { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }

const LANGUAGES = {
  it: { id: 'italian-basic', file: 'Italian_Basic', words: ['perché', "l'università", 'il gatto'] },
  pt: { id: 'portuguese-basic', file: 'Portuguese_Basic', words: ['a irmã', 'três', 'a praça'] },
  id: { id: 'indonesian-basic', file: 'Indonesian_Basic', words: ['kadang-kadang', 'Senin', 'terima kasih'] },
}

async function prepare(page: Page, language: keyof typeof LANGUAGES, isFromMemory = false) {
  const { id, file, words } = LANGUAGES[language]
  await page.route(`**/dicts/${file}.json*`, (route) =>
    route.fulfill({ json: words.map((name, index) => ({ name, trans: [`释义 ${index}`] })) }),
  )
  await page.addInitScript(
    ([dict, isOpen]) => {
      localStorage.setItem('currentDict', JSON.stringify(dict))
      localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen, type: 'hideAll', openBy: 'user' }))
    },
    [id, isFromMemory] as const,
  )
}
const word = (page: Page, text: string) => expect.poll(() => readWord(page), { timeout: 3000 }).toBe(text)

/** A letter that has a key on the keyboard of the user. The usual way to type it in a test sends no key. */
const pressLetter = (page: Page, key: string) =>
  page.evaluate((key) => void window.dispatchEvent(new KeyboardEvent('keydown', { key })), key)

test('Italian words can be typed on a usual keyboard, and with their own letters', async ({ page }) => {
  await prepare(page, 'it')
  await page.goto('/')
  await word(page, 'perché')
  await page.keyboard.press('Enter')
  await page.keyboard.type('perch')
  await typeMistake(page, 's')
  await expect(page.getByText('é 可以打 e')).toBeVisible()
  await page.keyboard.type('perche')
  await word(page, "l'università")
  await page.keyboard.type("l'universit")
  await pressLetter(page, 'à')
  await word(page, 'il gatto')
})

test('Portuguese words can be typed on a usual keyboard', async ({ page }) => {
  await prepare(page, 'pt')
  await page.goto('/')
  await word(page, 'a irmã')
  await page.keyboard.press('Enter')
  await page.keyboard.type('a irma')
  await word(page, 'três')
  await page.keyboard.type('tres')
  await word(page, 'a praça')
})

test('from memory, an accent that was left out in Portuguese is pointed out and is not a mistake', async ({ page }) => {
  await prepare(page, 'pt', true)
  await page.goto('/')
  await word(page, '______')
  await page.keyboard.press('Enter')
  await page.keyboard.type('a irma')
  await expect(page.getByText('注意 ã')).toBeVisible()
})

test('Indonesian words are typed as they are', async ({ page }) => {
  await prepare(page, 'id')
  await page.goto('/')
  await word(page, 'kadang-kadang')
  await page.keyboard.press('Enter')
  await page.keyboard.type('kadang-kadang')
  await word(page, 'Senin')
  await page.keyboard.type('senin')
  await word(page, 'terima kasih')
})

const SOUNDS = { it: 'l_13universit_68.mp3', pt: 'a_wirm_6b.mp3', id: 'kadang_19kadang.mp3' }
for (const language of ['it', 'pt', 'id'] as const)
  test(`a word that the service does not have is read by the sound of this site (${language})`, async ({ page }) => {
    await page.route('https://dict.youdao.com/**', (route) => route.fulfill({ status: 500 }))
    await page.route(`**/sounds/${language}/*`, (route) => route.fulfill({ path: 'public/sounds/correct.wav', contentType: 'audio/wav' }))
    await page.addInitScript(() => {
      const played: string[] = []
      Object.assign(window, { __own: played })
      const { play } = HTMLAudioElement.prototype
      HTMLAudioElement.prototype.play = function () {
        if (/\/sounds\/\w\w\//.test(this.src)) played.push(this.src.split('/').pop() ?? '')
        return play.call(this)
      }
    })
    await prepare(page, language)
    await page.goto('/')
    await word(page, LANGUAGES[language].words[0])
    await page.keyboard.press('Enter')
    if (language === 'it') {
      await page.keyboard.type('perche')
      await word(page, "l'università")
    }
    await expect.poll(() => page.evaluate(() => (window as Window & { __own?: string[] }).__own)).toContain(SOUNDS[language])
  })

for (const [language, typed] of [
  ['it', ['perche', 'luniversita']],
  ['pt', ['airma', 'tres']],
  ['id', ['kadangkadang', 'senin']],
] as const)
  test(`on a phone, the usual keys type the words (${language})`, async ({ browser }) => {
    const context = await browser.newContext({ ...phone, locale: 'zh-CN' })
    const page = await context.newPage()
    await prepare(page, language)
    await page.goto('/')
    await page
      .getByRole('button', { name: '开始练习' })
      .or(page.getByRole('link', { name: '开始练习' }))
      .first()
      .tap()
    const { words } = LANGUAGES[language]
    const shown = page.getByTestId('phone-word')
    await expect(shown).toHaveText(words[0])
    await expect(shown).toHaveAttribute('lang', language)
    const keys = page.getByRole('region', { name: '键盘' })
    for (const [index, letters] of typed.entries()) {
      for (const letter of letters) await keys.getByRole('button', { name: letter, exact: true }).tap()
      await expect(shown).toHaveText(words[index + 1])
    }
    await context.close()
  })

test('the dictionaries of Brazil have the accent of Brazil, and the others keep that of Portugal', async ({ page }) => {
  const sounds: string[] = []
  await page.route('https://dict.youdao.com/**', (route) => {
    if (route.request().url().includes('le=pt')) sounds.push('Portugal')
    return route.fulfill({ path: 'public/sounds/correct.wav', contentType: 'audio/wav' })
  })
  await page.route('**/sounds/pt-br/*', (route) => {
    sounds.push('Brazil')
    return route.fulfill({ path: 'public/sounds/correct.wav', contentType: 'audio/wav' })
  })
  await page.addInitScript(() => localStorage.setItem('currentDict', JSON.stringify('portuguese-brazil')))
  await page.goto('/')
  await page.waitForFunction(() => document.body.innerText.includes('按任意键'))
  await page.keyboard.press('Enter')
  await expect.poll(() => sounds).toContain('Brazil')

  sounds.length = 0
  await page.addInitScript(() => localStorage.setItem('currentDict', JSON.stringify('portuguese-basic')))
  await page.goto('/')
  await page.waitForFunction(() => document.body.innerText.includes('按任意键'))
  await page.keyboard.press('Enter')
  await expect.poll(() => sounds).toContain('Portugal')
  // The accent of the last dictionary is there until the page has started.
  await expect.poll(() => page.evaluate(() => localStorage.getItem('pronunciation'))).toContain('"type":"pt"')
})
