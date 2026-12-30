import { openData, saveBackup } from './backup-helpers'
import { PHONE_OPTIONS, openMenu, openWords, setBefore, touchKeys, typePhoneWord } from './phone-helpers'
import { type Page, createSilence, expect, readWord, test } from './setup'

/** Its first word is due in the review of the day. */
const WORDS = ['cancel', 'remote']
const meaning = (page: Page, word: string) => page.getByText(`${word} 的释义`, { exact: true })
const translationButton = (page: Page) => page.locator('header').getByRole('button', { name: /^开关释义显示/ })

const REPEATED = { isOpen: true, volume: 1, type: 'us', name: '美音', isLoop: true, isTransRead: false, transVolume: 1, rate: 1 }
const played = (page: Page) => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays ?? [])
const setShortSound = (page: Page) =>
  page.route('https://dict.youdao.com/**', (route) => route.fulfill({ status: 200, contentType: 'audio/wav', body: createSilence(0.2) }))

const giveWords = (page: Page, count: number) =>
  page.route('**/dicts/CET6_T.json', (route) =>
    route.fulfill({
      json: Array.from({ length: count }, (_, index) => WORDS[index % 20] ?? `word${'abcdefghijklmnopqrstuvwxyz'[index % 26]}`).map(
        (name) => ({
          name,
          trans: [`${name} 的释义`],
          usphone: '',
          ukphone: '',
        }),
      ),
    }),
  )

async function start(page: Page) {
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
}

test('a translation that is turned off stays off, until the user turns it on again', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
  await giveWords(page, 40)
  await page.goto('/')
  await expect(meaning(page, 'cancel')).toBeVisible()
  await translationButton(page).click()
  await expect(translationButton(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(meaning(page, 'cancel')).toHaveCount(0)

  const expectOff = async () => {
    await expect.poll(() => readWord(page)).toBe('cancel')
    await expect(translationButton(page)).toHaveAttribute('aria-pressed', 'false')
    await expect(meaning(page, 'cancel')).toHaveCount(0)
  }
  await page.locator('header').getByRole('button', { name: '第 1 章' }).click()
  await page.getByRole('option', { name: /第 2 章/ }).click()
  await expect(page.locator('header').getByRole('button', { name: '第 2 章' })).toBeVisible()
  await expectOff()
  await page.reload()
  await expectOff()
  await page.goto('/error-book')
  await page.goto('/')
  await expectOff()

  await openData(page)
  expect((await saveBackup(page)).settings).toMatchObject({ isTransVisible: false })
  await page.goto('/')
  await start(page)
  await page.keyboard.press('Control+Shift+v')
  await expect(meaning(page, 'cancel')).toBeVisible()
  await page.reload()
  await expect(meaning(page, 'cancel')).toBeVisible()
  await expect(translationButton(page)).toHaveAttribute('aria-pressed', 'true')
})

test('the missed words are typed from their translation, also when it is off for the chapters', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
  await setBefore(page, { isTransVisible: false })
  await giveWords(page, 2)
  await page.goto('/')
  await start(page)
  await page.keyboard.press('9')
  await page.waitForTimeout(100)
  await expect(page.locator('span.font-mono[class*="text-red"]')).toHaveCount(0)
  await page.keyboard.type('cancel', { delay: 30 })
  await expect.poll(() => readWord(page)).toBe('remote')
  await expect(meaning(page, 'remote')).toHaveCount(0)
  await page.keyboard.type('remote', { delay: 30 })
  await page
    .getByRole('region', { name: '练习结果' })
    .getByRole('button', { name: /^再练这/ })
    .click()
  await expect.poll(() => readWord(page)).toBe('______')
  await expect(meaning(page, 'cancel')).toBeVisible()
  // Here it can be turned off as well. That is only for these words.
  await translationButton(page).click()
  await expect(meaning(page, 'cancel')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('isTransVisible'))).toBe('false')
})

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)

  test('the translation stays off after a refresh', async ({ page }) => {
    await openWords(page, WORDS)
    await expect(meaning(page, 'cancel')).toBeVisible()
    await openMenu(page)
    await page.getByRole('switch', { name: '释义' }).click()
    await page.getByRole('dialog').getByRole('button', { name: '关闭' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(meaning(page, 'cancel')).toHaveCount(0)
    await typePhoneWord(page, 'cancel')
    await page.reload()
    await expect(page.getByTestId('phone-word')).toBeVisible()
    await expect(meaning(page, 'remote')).toHaveCount(0)
    await openMenu(page)
    await expect(page.getByRole('switch', { name: '释义' })).not.toBeChecked()
  })

  test('what a computer has set for the sound and the phonetic can be changed', async ({ page }) => {
    await setShortSound(page)
    await openWords(page, WORDS, { pronunciation: REPEATED, phoneticConfig: { isOpen: false, type: 'us' } })
    await touchKeys(page, 'c')
    // Twice is enough to know that it repeats. WebKit on Linux sometimes plays the second time for good, without an end.
    await expect.poll(async () => (await played(page)).length).toBeGreaterThan(1)

    await openMenu(page)
    await page.getByRole('button', { name: '全部设置' }).click()
    const phonetic = page.getByRole('switch', { name: '显示音标' })
    await expect(phonetic).not.toBeChecked()
    await phonetic.click()
    await expect(phonetic).toBeChecked()
    const repeat = page.getByRole('switch', { name: '循环朗读' })
    await expect(repeat).toBeChecked()
    await repeat.click()
    await expect(repeat).not.toBeChecked()
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('phoneticConfig') ?? '{}').isOpen)).toBe(true)

    // The visit starts the counting again.
    await page.goto('/')
    await touchKeys(page, 'c')
    await expect.poll(() => played(page)).toEqual(['cancel'])
    await page.waitForTimeout(1500)
    expect(await played(page)).toEqual(['cancel'])
  })
})

test('only the word in practice is repeated, not one that is read from the list', async ({ page }) => {
  await setShortSound(page)
  await page.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
  await setBefore(page, { pronunciation: REPEATED })
  await giveWords(page, 2)
  await page.goto('/')
  await start(page)
  await expect.poll(async () => (await played(page)).length).toBeGreaterThan(1)
  await page
    .getByRole('button', { name: /单词列表/ })
    .first()
    .click()
  await page.getByRole('dialog').getByRole('button', { name: /发音/ }).last().click()
  const readFromList = async () => (await played(page)).filter((word) => word === 'remote').length
  await expect.poll(readFromList).toBe(1)
  await page.waitForTimeout(1500)
  expect(await readFromList()).toBe(1)
})
