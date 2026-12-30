import { type Page, expect, readWord, test, typeMistake } from './setup'
import { devices } from '@playwright/test'

const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 13']
const phone = { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }

const WORDS = ['été', "l'œil", 'garçon', 'le week-end', 'où'].map((name) => ({ name, trans: [`释义 ${name}`] }))

async function prepare(page: Page, isFromMemory = false, words = WORDS) {
  await page.route('**/dicts/French_Gaozhong.json*', (route) => route.fulfill({ json: words }))
  await page.addInitScript((isOpen) => {
    localStorage.setItem('currentDict', JSON.stringify('french-gaozhong'))
    localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen, type: 'hideAll', openBy: 'user' }))
  }, isFromMemory)
}
const word = (page: Page, text: string) => expect.poll(() => readWord(page), { timeout: 3000 }).toBe(text)

/** A letter that has a key on the keyboard of the user. The usual way to type it in a test sends no key. */
const pressLetter = (page: Page, key: string) =>
  page.evaluate((key) => void window.dispatchEvent(new KeyboardEvent('keydown', { key })), key)

test('French words can be typed on a usual keyboard, and with their own letters', async ({ page }) => {
  await prepare(page)
  await page.goto('/')
  await word(page, 'été')
  await page.keyboard.press('Enter')
  await page.keyboard.type('ete')
  await word(page, "l'œil")
  // Nobody guesses it.
  await expect(page.getByText('œ 可以打 oe')).toBeVisible()
  await page.keyboard.type("l'oeil")
  await word(page, 'garçon')
  await page.keyboard.type('gar')
  await typeMistake(page, 's')
  await expect(page.getByText('ç 可以打 c')).toBeVisible()
  await page.keyboard.type('gar')
  await pressLetter(page, 'ç')
  await page.keyboard.type('on')
  await word(page, 'le week-end')
  await page.keyboard.type('le week-end')
  await word(page, 'où')
})

test('from memory, an accent that was left out is pointed out and is not a mistake', async ({ page }) => {
  await prepare(page, true)
  await page.goto('/')
  await word(page, '___')
  await page.keyboard.press('Enter')
  await page.keyboard.type('ete')
  await expect(page.getByText('注意 é')).toBeVisible()
})

test('a noun that the service does not have is read by the sound of this site, with its article', async ({ page }) => {
  await page.route('https://dict.youdao.com/**', (route) => route.fulfill({ status: 500 }))
  await page.route('**/sounds/fr/*', (route) => route.fulfill({ path: 'public/sounds/correct.wav', contentType: 'audio/wav' }))
  await page.addInitScript(() => {
    const played: string[] = []
    Object.assign(window, { __own: played })
    const { play } = HTMLAudioElement.prototype
    HTMLAudioElement.prototype.play = function () {
      if (this.src.includes('/sounds/fr/')) played.push(this.src.split('/').pop() ?? '')
      return play.call(this)
    }
  })
  await prepare(page, false, WORDS.slice(3))
  await page.goto('/')
  await word(page, 'le week-end')
  await page.keyboard.press('Enter')
  await expect.poll(() => page.evaluate(() => (window as Window & { __own?: string[] }).__own?.[0])).toBe('le_wweek_19end.mp3')
})

test('on a phone, the usual keys type French', async ({ browser }) => {
  const context = await browser.newContext({ ...phone, locale: 'zh-CN' })
  const page = await context.newPage()
  await prepare(page)
  await page.goto('/')
  await page
    .getByRole('button', { name: '开始练习' })
    .or(page.getByRole('link', { name: '开始练习' }))
    .first()
    .tap()
  const shown = page.getByTestId('phone-word')
  await expect(shown).toHaveText('été')
  await expect(shown).toHaveAttribute('lang', 'fr')
  const keys = page.getByRole('region', { name: '键盘' })
  const press = async (letters: string) => {
    for (const letter of letters) await keys.getByRole('button', { name: letter, exact: true }).tap()
  }
  await press('ete')
  await expect(shown).toHaveText("l'œil")
  await expect(page.getByText('œ 可以打 oe')).toBeVisible()
  await press('loeil')
  await expect(shown).toHaveText('garçon')
  await press('garcon')
  await expect(shown).toHaveText(/week-end/)
  await context.close()
})
