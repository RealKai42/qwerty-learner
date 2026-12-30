import { DAY, addData, cardRecord, openData, readData, readTable, saveBackup } from './backup-helpers'
import {
  PHONE_OPTIONS,
  expectToFitPhone,
  getKey,
  openMenu,
  openWords,
  readPhoneWord,
  setBefore,
  touchKey,
  touchKeys,
} from './phone-helpers'
import { type Page, expect, readWord, test, typeMistake } from './setup'

const DICTATION = { isOpen: true, type: 'hideAll', openBy: 'user' }
const HIDDEN = { isLetterCountShown: false, wordDictationConfig: DICTATION }
const meaning = (page: Page, word: string) =>
  page.locator('span.text-center.font-sans.max-w-4xl').getByText(`${word} 的释义`, { exact: true })
const phoneMeaning = (page: Page, word: string) => page.locator('div').getByText(`${word} 的释义`, { exact: true }).and(page.locator('div'))
const records = async (page: Page) =>
  (await readTable(page, 'wordRecords')).map(({ word, wrongCount, mistakes }) => ({ word, wrongCount, mistakes }))
const countSwitch = (page: Page) => page.getByRole('switch', { name: '显示字母个数' })

/** Fingers that do not wait for the page. On a slow machine, `touchKeys` can take half a second for two letters. */
async function touchKeysFast(page: Page, letters: string) {
  const places: { x: number; y: number }[] = []
  for (const letter of letters) {
    const box = await getKey(page, letter).boundingBox()
    if (!box) throw new Error(`There is no key for ${letter}`)
    places.push({ x: box.x + box.width / 2, y: box.y + box.height / 2 })
  }
  await Promise.all(places.map(({ x, y }) => page.touchscreen.tap(x, y)))
}

/**
 * The page is busy around the first of these keys, and handles all of them late. Their time stamps still say when they went down,
 * and the ones after the first are a slow finger's.
 */
async function typeWhileBusy(page: Page, letters: string) {
  await page.evaluate(async (letters) => {
    const start = performance.now()
    while (performance.now() < start + 700);
    for (const [index, key] of Array.from(letters).entries()) {
      const event = new KeyboardEvent('keydown', { key, code: `Key${key.toUpperCase()}`, bubbles: true, cancelable: true })
      Object.defineProperty(event, 'timeStamp', { value: start + index * 350 })
      document.body.dispatchEvent(event)
      await new Promise((resolve) => setTimeout(resolve, 50))
      while (index === 0 && performance.now() < start + 1500);
    }
  }, letters)
}

async function openComputer(page: Page, words: string[], storage: Record<string, unknown> = HIDDEN) {
  await setBefore(page, storage)
  await page.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
  await page.route('**/dicts/CET6_T.json', (route) =>
    route.fulfill({ json: words.map((name) => ({ name, trans: [`${name} 的释义`], usphone: '', ukphone: '' })) }),
  )
  await page.goto('/')
  await expect(page.locator('.tooltip-info')).toBeVisible()
}

async function start(page: Page) {
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
}

const hasLine = (page: Page, selector: string) =>
  expect.poll(() => page.locator(selector).evaluate((element) => getComputedStyle(element).boxShadow)).toMatch(/inset/)

/** The size of the place of the word, which must not tell anything about it. */
const readPlace = (page: Page) =>
  page.locator('.tooltip-info > div').evaluate((element) => {
    const { width, height } = element.getBoundingClientRect()
    return [Math.round(width), Math.round(height)]
  })
const readPhonePlace = (page: Page) =>
  page.getByTestId('phone-word').evaluate((element) => {
    const line = element.getBoundingClientRect()
    return [getComputedStyle(element).fontSize, Math.round(line.width), Math.round(line.height), Math.round(line.top)]
  })

test.describe('on a computer', () => {
  test('the switch is on at first, and takes the places of the letters away without starting the practice', async ({ page }) => {
    await openComputer(page, ['cancel', 'be'], { wordDictationConfig: DICTATION })
    await start(page)
    await expect.poll(() => readWord(page)).toBe('______')
    await page.getByRole('button', { name: '隐藏方式' }).click()
    await expect(countSwitch(page)).toBeChecked()
    await countSwitch(page).click()
    await expect(countSwitch(page)).not.toBeChecked()
    await expect.poll(() => readWord(page)).toBe('')

    // The places of the other letters are on show then.
    await page.getByRole('radio', { name: '隐藏元音' }).click()
    await expect(countSwitch(page)).toBeDisabled()
    await expect(countSwitch(page)).toBeChecked()
    await expect.poll(() => readWord(page)).toBe('c_nc_l')
    await page.getByRole('radio', { name: '全部隐藏' }).click()
    await expect(countSwitch(page)).not.toBeChecked()

    await page.keyboard.press('Escape')
    await expect(page.getByText(/^按任意键/)).toBeVisible()
    await page.reload()
    // The fixture turns the dictation off on every load.
    await page.getByRole('button', { name: /^默写模式/ }).click()
    await expect.poll(() => readWord(page)).toBe('')
    await openData(page)
    expect((await saveBackup(page)).settings).toMatchObject({ isLetterCountShown: false })
  })

  test('only what is typed is on show, and nothing tells how long the words are', async ({ page }) => {
    await openComputer(page, ['be', 'internationalization', 'at'])
    await start(page)
    await hasLine(page, '.tooltip-info > div')
    const place = await readPlace(page)
    const next = page.locator('p.font-mono')
    await expect(next).toHaveText('')
    expect(await page.locator('#root').innerText()).not.toContain('_')
    await expect(page.locator('[title*="_"]')).toHaveCount(0)
    const nextWidth = await next.locator('span').evaluate((line) => line.getBoundingClientRect().width)
    await page.keyboard.type('b')
    await expect.poll(() => readWord(page)).toBe('b')
    expect(await readPlace(page)).toEqual(place)
    await page.keyboard.type('e')

    await expect(meaning(page, 'internationalization')).toBeVisible()
    expect(await readWord(page)).toBe('')
    expect(await readPlace(page)).toEqual(place)
    expect(
      await next
        .last()
        .locator('span')
        .evaluate((line) => line.getBoundingClientRect().width),
    ).toBe(nextWidth)
    await page.waitForTimeout(600)
    await page.keyboard.type('internationalizatio', { delay: 20 })
    await expect.poll(() => readWord(page)).toBe('internationalizatio')
    // There is still room, because the word is not over.
    const [last, line] = await page.evaluate(() => {
      const place = document.querySelector('.tooltip-info > div')
      const letters = place?.querySelectorAll('span.font-mono') ?? []
      return [letters[letters.length - 1], place].map((element) => element?.getBoundingClientRect().right ?? 0)
    })
    expect(line - last).toBeGreaterThan(20)
    await page.keyboard.type('n')
    await expect(meaning(page, 'at')).toBeVisible()
    await expect.poll(() => records(page)).toMatchObject([{ wrongCount: 0 }, { wrongCount: 0 }])
  })

  test('a wrong letter is on show, and the word starts over', async ({ page }) => {
    await openComputer(page, ['cancel', 'remote'])
    await start(page)
    await page.keyboard.type('can', { delay: 20 })
    await page.evaluate(() => {
      const seen: string[] = []
      Object.assign(window, { seen })
      new MutationObserver(() => {
        const wrong = document.querySelector('.tooltip-info [class*="text-red-600"]')
        if (wrong) seen.push(document.querySelector('.tooltip-info')?.textContent ?? '')
      }).observe(document.body, { subtree: true, childList: true, attributes: true })
    })
    await typeMistake(page, 's')
    expect(await readWord(page)).toBe('')
    expect(new Set(await page.evaluate(() => (window as Window & { seen?: string[] }).seen))).toEqual(new Set(['cans']))
    await page.waitForTimeout(400)
    await page.keyboard.type('cancel', { delay: 20 })
    await expect.poll(() => records(page)).toEqual([{ word: 'cancel', wrongCount: 1, mistakes: { 3: ['s'] } }])
  })

  test('letters after the end of the word are no mistake in the next one, also not a Space', async ({ page }) => {
    await openComputer(page, ['kind', 'remote', 'govern'])
    await start(page)
    // Without a delay, a slow machine is not much slower than the half second that these letters have.
    await page.keyboard.type('kin', { delay: 60 })
    await page.keyboard.type('dly')
    await expect(meaning(page, 'remote')).toBeVisible()
    expect(await readWord(page)).toBe('')
    await page.waitForTimeout(700)
    await page.keyboard.press('Space')
    await page.keyboard.type('remote', { delay: 20 })
    await expect(meaning(page, 'govern')).toBeVisible()
    await expect.poll(() => records(page)).toMatchObject([{ wrongCount: 0 }, { wrongCount: 0 }])
    // A while later, it is one.
    await page.waitForTimeout(700)
    await typeMistake(page, 'x')
    await page.waitForTimeout(400)
    await page.keyboard.type('govern', { delay: 20 })
    await expect.poll(() => records(page)).toMatchObject([{ wrongCount: 0 }, { wrongCount: 0 }, { wrongCount: 1, mistakes: { 0: ['x'] } }])
  })

  test('they are none either when the page is busy at the end of the word', async ({ page }) => {
    await openComputer(page, ['kind', 'remote', 'govern'])
    await start(page)
    await page.keyboard.type('kin', { delay: 60 })
    await typeWhileBusy(page, 'dly')
    await expect(meaning(page, 'remote')).toBeVisible()
    await page.waitForTimeout(700)
    await page.keyboard.type('remote', { delay: 20 })
    await expect.poll(() => records(page)).toMatchObject([{ wrongCount: 0 }, { wrongCount: 0 }])
  })

  test('whoever types on without a break has begun the next word, and its mistakes count', async ({ page }) => {
    await openComputer(page, ['cancel', 'remote', 'govern'])
    await start(page)
    await page.keyboard.type('canceltemote', { delay: 60 })
    await page.waitForTimeout(700)
    await page.keyboard.type('remote', { delay: 20 })
    await expect(meaning(page, 'govern')).toBeVisible()
    await expect.poll(() => records(page)).toMatchObject([{ wrongCount: 0 }, { word: 'remote', wrongCount: 1 }])
  })

  test('an extra letter that begins the next word can be typed again', async ({ page }) => {
    await openComputer(page, ['cat', 'show', 'govern'])
    await start(page)
    await page.keyboard.type('cats', { delay: 60 })
    await expect.poll(() => readWord(page)).toBe('s')
    await page.waitForTimeout(700)
    await page.keyboard.type('show', { delay: 20 })
    await expect(meaning(page, 'govern')).toBeVisible()
    await expect.poll(() => records(page)).toMatchObject([{ wrongCount: 0 }, { word: 'show', wrongCount: 0 }])
  })

  test('the extra letter is forgotten with its word', async ({ page }) => {
    await openComputer(page, ['cat', 'show', 'be'])
    await start(page)
    await page.keyboard.type('cats', { delay: 60 })
    await expect.poll(() => readWord(page)).toBe('s')
    await page.locator('p.font-mono').last().click()
    await expect(meaning(page, 'be')).toBeVisible()
    await page.waitForTimeout(700)
    await typeMistake(page, 's')
    await page.waitForTimeout(400)
    await page.keyboard.type('be', { delay: 20 })
    await expect.poll(() => records(page)).toMatchObject([{ word: 'cat' }, { word: 'be', wrongCount: 1, mistakes: { 0: ['s'] } }])
  })

  test('a word that comes again at once is known, so nothing in it is an extra letter', async ({ page }) => {
    await openComputer(page, ['cancel', 'remote'], { ...HIDDEN, loopWordConfig: { times: 3 } })
    await start(page)
    await page.keyboard.type('cancel', { delay: 60 })
    await page.keyboard.type('x')
    await page.waitForTimeout(700)
    await page.keyboard.type('cancel', { delay: 60 })
    await expect.poll(() => records(page)).toMatchObject([{ wrongCount: 0 }, { wrongCount: 1, mistakes: { 0: ['x'] } }])
  })

  test('with the places of the letters, everything is as before', async ({ page }) => {
    await openComputer(page, ['kind', 'remote'], { wordDictationConfig: DICTATION })
    await start(page)
    await page.keyboard.type('kind', { delay: 20 })
    await page.keyboard.type('l')
    await page.waitForTimeout(700)
    await page.keyboard.type('remote', { delay: 20 })
    await expect.poll(() => records(page)).toMatchObject([{ wrongCount: 0 }, { wrongCount: 1, mistakes: { 0: ['l'] } }])
  })

  test('a word that is too short waits for the rest, and a look at the answer does not move away', async ({ page }) => {
    await openComputer(page, ['kindness', 'be'])
    await start(page)
    await page.keyboard.type('kind', { delay: 20 })
    await page.waitForTimeout(800)
    expect(await readWord(page)).toBe('kind')
    await page.keyboard.down('Tab')
    await expect.poll(() => readWord(page)).toBe('kindness')
    await page.keyboard.up('Tab')
    await expect.poll(() => readWord(page)).toBe('kind')

    await page.keyboard.type('ness', { delay: 20 })
    await expect(meaning(page, 'be')).toBeVisible()
    const box = await page.locator('.tooltip-info > div').boundingBox()
    if (!box) throw new Error('There is no word')
    // At the end of the line, where the short word does not reach.
    await page.mouse.move(box.x + box.width - 6, box.y + box.height / 2)
    await expect.poll(() => readWord(page)).toBe('be')
    await page.waitForTimeout(300)
    expect(await readWord(page)).toBe('be')
    expect((await page.locator('.tooltip-info > div').boundingBox())?.width).toBe(box.width)
  })

  test('with the input kept, the wrong letters stay until they are taken back', async ({ page }) => {
    await openComputer(page, ['cancel', 'remote'], { ...HIDDEN, errorHandleConfig: { type: 'continue' } })
    await start(page)
    await page.keyboard.type('cansel', { delay: 20 })
    await expect.poll(() => readWord(page)).toBe('cansel')
    await expect(page.locator('.tooltip-info [class*="text-red-600"]')).toHaveText(['s'])
    for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace')
    await expect.poll(() => readWord(page)).toBe('can')
    await page.keyboard.type('cel', { delay: 20 })
    await expect(meaning(page, 'remote')).toBeVisible()
    await expect.poll(() => records(page)).toEqual([{ word: 'cancel', wrongCount: 1, mistakes: { 3: ['s'] } }])
  })

  test('a phrase does not say that there is a space', async ({ page }) => {
    await openComputer(page, ['give up', 'remote'])
    await start(page)
    await page.keyboard.type('give', { delay: 20 })
    expect(await readWord(page)).toBe('give')
    await page.keyboard.press('Space')
    await expect.poll(() => readWord(page)).toBe('give ')
    await page.keyboard.type('up', { delay: 20 })
    await expect.poll(() => records(page)).toMatchObject([{ word: 'give up', wrongCount: 0 }])
  })

  test('the finished word is on show in full, and so is one after three mistakes while the user listens', async ({ page }) => {
    await openComputer(page, ['cancel', 'remote'], { isLetterCountShown: false, isListening: true })
    await start(page)
    await expect.poll(() => readWord(page)).toBe('')
    await page.waitForTimeout(700)
    for (let i = 0; i < 3; i++) {
      await typeMistake(page, 'x')
      await page.waitForTimeout(400)
    }
    await expect.poll(() => readWord(page)).toBe('cancel')
    await page.keyboard.type('cancel', { delay: 20 })
    await expect(meaning(page, 'remote')).toBeHidden()
    await page.waitForTimeout(1200)
    await expect.poll(() => readWord(page)).toBe('')
    await page.keyboard.type('remote', { delay: 20 })
    await expect.poll(() => readWord(page)).toBe('remote')
    await expect(meaning(page, 'remote')).toBeVisible()
  })

  test('the missed words of a chapter follow the switch too', async ({ page }) => {
    await openComputer(page, ['cancel', 'be'], { isLetterCountShown: false, autoReview: { isOpen: false } })
    await start(page)
    await typeMistake(page, 'x')
    await page.waitForTimeout(400)
    await page.keyboard.type('cancel', { delay: 20 })
    await expect.poll(() => readWord(page)).toBe('be')
    await page.keyboard.type('be', { delay: 20 })
    await expect(page.getByRole('region', { name: '练习结果' })).toBeVisible()
    await page.waitForTimeout(700)
    await page.keyboard.press('r')
    await expect(meaning(page, 'cancel')).toBeVisible()
    expect(await readWord(page)).toBe('')
    await page.keyboard.type('can', { delay: 20 })
    await expect.poll(() => readWord(page)).toBe('can')
  })
})

test('a familiar word in the review of the day is typed on the line', async ({ page }) => {
  await setBefore(page, { hasSeenReviewIntro: true, isLetterCountShown: false })
  await page.goto('/')
  await expect(page.getByRole('link', { name: '记单词' })).toBeVisible()
  await readData(page)
  const day = (days: number) => Math.floor(Date.now() / 1000) - days * DAY
  await addData(page, { cards: [17, 14].map((days) => cardRecord('cancel', day(days))) })
  await page.goto('/')
  await page.getByRole('button', { name: '今日复习 1 词' }).click()
  await expect(page.getByText('看着中文，把词打出来')).toBeVisible()
  await expect.poll(() => readPhoneWord(page)).toBe('')
  await page.waitForTimeout(400)
  await page.keyboard.type('can', { delay: 30 })
  await expect.poll(() => readPhoneWord(page)).toBe('can')
  await page.keyboard.type('cel', { delay: 30 })
  await expect(page.getByText(/^打对了/)).toBeVisible()
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
})

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)

  test('the setting is beside what to hide, and the letters come one by one on the line', async ({ page }) => {
    await openWords(page, ['cancel', 'be'], { wordDictationConfig: DICTATION, hasPeekedOnPhone: true })
    await expect.poll(() => readPhoneWord(page)).toBe('______')
    await openMenu(page)
    await page.getByRole('button', { name: '全部设置' }).click()
    await expect(countSwitch(page)).toBeChecked()
    await countSwitch(page).click()
    await page.goBack()
    await expect.poll(() => readPhoneWord(page)).toBe('')
    await touchKeys(page, 'can')
    await expect.poll(() => readPhoneWord(page)).toBe('can')

    await touchKey(page, 'q')
    await expect.poll(() => readPhoneWord(page)).toBe('')
    await touchKeys(page, 'cancel')
    await expect(meaning(page, 'be').or(phoneMeaning(page, 'be')).first()).toBeVisible()
    await expect.poll(() => records(page)).toEqual([{ word: 'cancel', wrongCount: 1, mistakes: { 3: ['q'] } }])
  })

  test('the size of the line and of the letters does not tell how long the word is', async ({ page }) => {
    await openWords(page, ['be', 'internationalization', 'at'], { ...HIDDEN, hasPeekedOnPhone: true })
    await expect.poll(() => readPhoneWord(page)).toBe('')
    await hasLine(page, '[data-testid="phone-word"]')
    const place = await readPhonePlace(page)
    const next = page.getByRole('button', { name: '下一个词' })
    await expect(next.locator('span.font-mono')).toHaveText('')
    const nextBox = await next.boundingBox()
    await touchKeys(page, 'b')
    expect(await readPhonePlace(page)).toEqual(place)
    await touchKeys(page, 'e')
    await expect(phoneMeaning(page, 'internationalization')).toBeVisible()
    expect(await readPhonePlace(page)).toEqual(place)
    expect(await next.boundingBox()).toEqual(nextBox)
    await touchKeys(page, 'internationalizatio')
    await expect.poll(() => readPhoneWord(page)).toBe('internationalizatio')
    await expectToFitPhone(page)
    const box = await page.getByTestId('phone-word').boundingBox()
    if (!box) throw new Error('There is no word')
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await expect.poll(() => readPhoneWord(page)).toBe('internationalization')
    await page.mouse.up()
    await expect.poll(() => readPhoneWord(page)).toBe('internationalizatio')
    await touchKeys(page, 'n')
    await expect(phoneMeaning(page, 'at')).toBeVisible()
  })

  test('letters after the end of the word are no mistake in the next one', async ({ page }) => {
    await openWords(page, ['kind', 'remote', 'govern'], { ...HIDDEN, hasPeekedOnPhone: true })
    await expect(getKey(page, 'k')).toBeVisible()
    await touchKeysFast(page, 'kindl')
    await expect(phoneMeaning(page, 'remote')).toBeVisible()
    await page.waitForTimeout(700)
    await touchKeys(page, 'remote')
    await expect.poll(() => records(page)).toMatchObject([{ wrongCount: 0 }, { wrongCount: 0 }])
  })

  test('they are none either when the phone is busy at the end of the word', async ({ page }) => {
    await openWords(page, ['kind', 'remote', 'govern'], { ...HIDDEN, hasPeekedOnPhone: true })
    await expect(getKey(page, 'k')).toBeVisible()
    await touchKeys(page, 'kin')
    await typeWhileBusy(page, 'dly')
    await expect(phoneMeaning(page, 'remote')).toBeVisible()
    await page.waitForTimeout(700)
    await touchKeys(page, 'remote')
    await expect.poll(() => records(page)).toMatchObject([{ wrongCount: 0 }, { wrongCount: 0 }])
  })

  test('an extra letter that begins the next word can be typed again, and more than three are its mistakes', async ({ page }) => {
    await openWords(page, ['cat', 'show', 'govern'], { ...HIDDEN, hasPeekedOnPhone: true })
    await expect(getKey(page, 'k')).toBeVisible()
    await touchKeysFast(page, 'cats')
    await expect.poll(() => readPhoneWord(page)).toBe('s')
    await page.waitForTimeout(700)
    await touchKeys(page, 'showqqqq')
    await page.waitForTimeout(900)
    await touchKeys(page, 'govern')
    await expect.poll(() => records(page)).toMatchObject([{ wrongCount: 0 }, { wrongCount: 0 }, { word: 'govern', wrongCount: 1 }])
  })

  test('a long phrase stays inside the margins', async ({ page }) => {
    await openWords(page, ['as a matter of fact it does', 'be'], { ...HIDDEN, hasPeekedOnPhone: true })
    await expect(getKey(page, 'k')).toBeVisible()
    await touchKeys(page, 'asamatteroffactitdoe')
    await expect.poll(() => readPhoneWord(page)).toContain('doe')
    const box = await page.getByTestId('phone-word').boundingBox()
    expect(box?.x).toBeGreaterThanOrEqual(12)
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(378)
  })

  test('after two mistakes, the word is on show', async ({ page }) => {
    await openWords(page, ['cancel', 'remote'], { ...HIDDEN, hasPeekedOnPhone: true })
    await touchKeys(page, 'q')
    await page.waitForTimeout(900)
    expect(await readPhoneWord(page)).toBe('')
    await touchKeys(page, 'q')
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  })
})
