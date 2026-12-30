import { readTable } from './backup-helpers'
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

for (const isFromMemory of [false, true]) {
  test(`a Space after every word is no mistake, accents left out or not, ${isFromMemory ? 'from memory' : 'in view'}`, async ({ page }) => {
    const phrases = ['tout à fait', 'le café', "l'été", 'à côté', 'où'].map((name) => ({ name, trans: [`释义 ${name}`] }))
    await prepare(page, isFromMemory, phrases)
    await page.goto('/')
    await expect.poll(() => readWord(page)).not.toBe('')
    await page.keyboard.press('Enter')
    await expect(page.getByText(/按任意键/)).toBeHidden()
    // After é, the Space also ends the time in which the accent is pointed out. Some press it twice, or late, or type on.
    await page.keyboard.type('tout a fait le cafe ', { delay: 40 })
    await page.keyboard.type(' ', { delay: 40 })
    await page.keyboard.type("l'ete", { delay: 40 })
    await page.waitForTimeout(1500)
    await page.keyboard.type(' a coteou ', { delay: 40 })
    await expect(page.getByRole('region', { name: '练习结果' })).toBeVisible()
    await expect
      .poll(async () => (await readTable(page, 'wordRecords')).map(({ word, wrongCount }) => [word, wrongCount]))
      .toEqual(phrases.map(({ name }) => [name, 0]))
  })
}

test('a Space that is missing in a phrase is a mistake', async ({ page }) => {
  await prepare(page, true, [{ name: 'à côté', trans: ['在旁边'] }])
  await page.goto('/')
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await page.keyboard.type(' a', { delay: 40 })
  await typeMistake(page, 'c')
  await page.keyboard.type('a cote', { delay: 40 })
  await expect(page.getByText(/注意 .*é/)).toBeVisible()
  await expect(page.getByRole('region', { name: '练习结果' })).toBeVisible()
  await expect.poll(async () => (await readTable(page, 'wordRecords')).map(({ wrongCount }) => wrongCount)).toEqual([1])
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

test('on a phone, a phrase from memory needs no Space and no accents', async ({ browser }) => {
  const context = await browser.newContext({ ...phone, locale: 'zh-CN' })
  const page = await context.newPage()
  await prepare(
    page,
    true,
    ['tout à fait', 'à côté', 'où'].map((name) => ({ name, trans: [`释义 ${name}`] })),
  )
  await page.addInitScript(() => localStorage.setItem('hasStartedOnPhone', 'true'))
  await page.goto('/')
  const keys = page.getByRole('region', { name: '键盘' })
  const press = async (letters: string) => {
    for (const letter of letters) await keys.getByRole('button', { name: letter, exact: true }).tap()
  }
  // The words beside it have their meanings too, which only a wide phone shows.
  const meaning = (word: string) => page.getByText(`释义 ${word}`).locator('visible=true')
  await expect(meaning('tout à fait')).toBeVisible()
  await press('toutafait')
  await expect(meaning('à côté')).toBeVisible()
  await press('acote')
  await expect(meaning('où')).toBeVisible()
  await press('ou')
  await expect(page.getByTestId('phone-results')).toBeVisible()
  const records = await readTable(page, 'wordRecords')
  expect(records.map(({ word, wrongCount }) => [word, wrongCount])).toEqual([
    ['tout à fait', 0],
    ['à côté', 0],
    ['où', 0],
  ])
  await context.close()
})
