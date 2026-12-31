import { listChapters, matchTexts, readTexts } from '../../scripts/chapterTexts'
import { currentText } from './paste-helpers'
import {
  PHONE_OPTIONS,
  emulatePhone,
  expectToFitPhone,
  phoneResults,
  readLine,
  setBefore,
  typeLine,
  typePhoneWord,
  waitForResults,
} from './phone-helpers'
import { type Page, expect, readWord, test, typeMistake } from './setup'
import { readFileSync } from 'node:fs'

const WORDS: { name: string; trans: string[] }[] = JSON.parse(readFileSync('public/dicts/CET4_T.json', 'utf-8'))
const NAMES = WORDS.map(({ name }) => name)
const LAST_CHAPTER = Math.ceil(NAMES.length / 20) - 1
const texts = readTexts()
const offer = matchTexts(texts, listChapters({}, WORDS))[0]
const LINES = texts.find(({ id }) => id === offer.id)?.text.flat() ?? []

const results = (page: Page) => page.getByRole('region', { name: '练习结果' })
const offerRow = (page: Page) => page.getByText(`短文《${offer.titleZh}》，用到这章的 ${offer.words.length} 个词`)
const startButton = (page: Page) => page.getByRole('button', { name: '打短文' })
const sentence = (page: Page) => page.locator('[data-testid="sentence"][aria-current]')
/** A key right after the last letter may have been meant for the word. */
const waitForKeys = (page: Page) => page.waitForTimeout(700)

/** Opens a chapter at its last word, as if the others were typed before. */
async function openAtEnd(page: Page, chapter = 0) {
  const words = NAMES.slice(chapter * 20, chapter * 20 + 20)
  await page.addInitScript((chapter) => localStorage.setItem('currentChapter', String(chapter)), chapter)
  await setBefore(page, {
    chapterProgress: { dictId: 'cet4', chapter, index: words.length - 1, order: words.map((_, index) => index) },
  })
  await page.goto('/')
  return words[words.length - 1]
}
async function finish(page: Page, chapter = 0, isMissed = false) {
  const word = await openAtEnd(page, chapter)
  await expect.poll(() => readWord(page)).toBe(word)
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  if (isMissed) await typeMistake(page, '9')
  await page.keyboard.type(word, { delay: 30 })
  await expect(results(page)).toBeVisible()
}
async function typeText(page: Page) {
  for (const { en } of LINES) {
    await expect(currentText(page)).toHaveText(en)
    await page.keyboard.type(`${en} `)
  }
}

test('the results offer the text of the chapter, and Enter still opens the next chapter', async ({ page }) => {
  await finish(page)
  await expect(offerRow(page)).toBeVisible()
  await expect(startButton(page)).toBeVisible()
  await waitForKeys(page)
  await page.keyboard.press('Enter')
  await expect.poll(() => readWord(page)).toBe(NAMES[20])
})

test('T opens the text, but not when it comes right after the last letter', async ({ page }) => {
  await finish(page)
  await expect(offerRow(page)).toBeVisible()
  await page.keyboard.press('t')
  await waitForKeys(page)
  await expect(results(page)).toBeVisible()
  await page.keyboard.press('t')
  await expect(sentence(page)).toContainText(LINES[0].en)
  // The key that opened it is not typed.
  await expect(sentence(page).locator('[data-state="right"], [data-state="wrong"]')).toHaveCount(0)
})

test('the text is typed to its end, then once more without the words of the chapter, and leads to the next chapter', async ({ page }) => {
  test.slow()
  await finish(page)
  await startButton(page).click()
  await expect(page.getByText('AI 写的短文')).toBeVisible()
  await typeText(page)
  await expect(results(page)).toContainText('短文打完了')
  await expect(results(page)).toContainText('CET-4 第 1 章的短文')

  // A quotation would look like one from a book.
  await page.getByRole('button', { name: '分享成绩' }).click()
  const styles = page.getByRole('dialog', { name: '分享成绩' }).getByRole('group', { name: '样式' }).getByRole('button')
  await expect(styles).toHaveText(['大数字', '成语', '打卡'])
  await page.keyboard.press('Escape')
  await expect(styles).toHaveCount(0)

  await page.getByRole('button', { name: /挖掉/ }).click()
  await expect(sentence(page)).toBeVisible()
  const hidden = (LINES[0].en.toLowerCase().match(/[a-z'-]+/g) ?? []).filter((word) => offer.words.includes(word))
  expect(hidden).not.toEqual([])
  // Each letter is a blank.
  await expect(sentence(page).locator('[data-state="blank"]')).toHaveCount(hidden.join('').length)

  await page.keyboard.press('Escape')
  await expect.poll(() => readWord(page)).toBe(NAMES[20])
})

test('a phrase of the chapter is left out as a whole, and is bold as a whole once it is typed', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('currentDict', '"pep-2024-ba1"')
    localStorage.setItem('currentChapter', '2')
  })
  await setBefore(page, {
    chapterProgress: { dictId: 'pep-2024-ba1', chapter: 2, index: 19, order: Array.from({ length: 20 }, (_, index) => index) },
  })
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('turn around')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await page.keyboard.type('turn around', { delay: 30 })
  await startButton(page).click()

  // None of the other words of the sentence belongs to the chapter.
  const line = 'Gao Yang and three friends decided to get together on Saturday.'
  await expect(currentText(page)).toHaveText(line)
  await page.getByRole('button', { name: /^提示/ }).click()
  await page.getByRole('menuitemradio', { name: /挖空/ }).click()
  await expect(sentence(page).locator('[data-state="blank"]')).toHaveCount('gettogether'.length)
  await page.keyboard.type(`${line} `)
  const bold = page.locator('[data-testid="sentence"]').first().locator('[class*="_target_"]')
  await expect.poll(async () => (await bold.allTextContents()).join('')).toBe('gettogether')
})

test('the text can be left for the next chapter at any time, and goes on where it was', async ({ page }) => {
  await finish(page)
  await startButton(page).click()
  await expect(sentence(page)).toContainText(LINES[0].en)
  await page.keyboard.type(`${LINES[0].en} `)
  await expect(sentence(page)).toContainText(LINES[1].en)
  const url = page.url()
  await page.keyboard.press('Escape')
  await expect.poll(() => readWord(page)).toBe(NAMES[20])
  await page.goto(url)
  await expect(sentence(page)).toContainText(LINES[1].en)
})

test('the text is offered after the missed words as well, and leads to the next chapter', async ({ page }) => {
  await finish(page, 0, true)
  await waitForKeys(page)
  await page.keyboard.press('r')
  await expect(results(page)).toBeHidden()
  const word = NAMES[19]
  await expect(page.getByText(/看释义默写/)).toBeVisible()
  await page.keyboard.press('Enter')
  await page.keyboard.type(word, { delay: 30 })
  await expect(results(page)).toBeVisible()
  await expect(offerRow(page)).toBeVisible()
  await waitForKeys(page)
  await page.keyboard.press('t')
  await expect(sentence(page)).toContainText(LINES[0].en)
  await page.keyboard.press('Escape')
  await expect.poll(() => readWord(page)).toBe(NAMES[20])
})

test('a text that has moved to another chapter still has blanks', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('articleConfig', JSON.stringify({ mode: 'cloze' })))
  await page.goto(`/articles?id=${encodeURIComponent(`chapter:cet4:${LAST_CHAPTER}:${offer.id}`)}`)
  await expect(sentence(page)).toBeVisible()
  await expect(sentence(page).locator('[data-state="blank"]')).not.toHaveCount(0)
})

test('a page from before a new version still finds the text', async ({ page, request }) => {
  const asked = page.waitForRequest(/chapter-texts\/text-/)
  await finish(page)
  await startButton(page).click()
  const url = new URL((await asked).url())
  // The version is not a part of the name of the file, so a page with an older one gets the same.
  expect(url.search).toMatch(/^\?[0-9a-f]{10}$/)
  const old = await request.get(`${url.origin}${url.pathname}?0123456789`)
  expect((await old.json()).titleZh).toBe(offer.titleZh)
})

test('the statistics call the text after its chapter', async ({ page }) => {
  await finish(page)
  await startButton(page).click()
  await expect(sentence(page)).toContainText(LINES[0].en)
  await page.keyboard.type(`${LINES[0].en} `)
  await expect(sentence(page)).toContainText(LINES[1].en)
  await page.goto('/analysis')
  await expect(page.getByText('CET-4 第 1 章的短文').first()).toBeVisible()
})

test('a chapter without a text has nothing to say about it', async ({ page }) => {
  await finish(page, LAST_CHAPTER)
  await expect(page.getByRole('button', { name: '重复本章' })).toBeVisible()
  await waitForKeys(page)
  await expect(startButton(page)).toBeHidden()
  await page.keyboard.press('t')
  await expect(results(page)).toBeVisible()
})

test.describe('without the list', () => {
  test.use({ expectedErrors: [/chapter-texts/, /Failed to load resource/] })
  test('the results are the same as ever', async ({ page }) => {
    await page.route('**/chapter-texts/dict-*', (route) => route.abort())
    await finish(page)
    await waitForKeys(page)
    await expect(startButton(page)).toBeHidden()
    await page.keyboard.press('Enter')
    await expect.poll(() => readWord(page)).toBe(NAMES[20])
  })
})

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)

  test('the text is offered, typed, and leads to the next chapter', async ({ page }) => {
    test.slow()
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true })
    await typePhoneWord(page, await openAtEnd(page))
    await waitForResults(page)
    await expect(phoneResults(page)).toContainText(offer.titleZh)
    await expectToFitPhone(page)

    await startButton(page).tap()
    await expect.poll(() => readLine(page)).toBe(LINES[0].en)
    await expect(page.getByText(/AI 写的短文/)).toBeVisible()
    for (const { en } of LINES) await typeLine(page, en)
    await waitForResults(page)
    await expect(phoneResults(page)).toContainText('短文打完了')
    await expectToFitPhone(page)
    await page.getByRole('button', { name: '下一章' }).tap()
    await expect(page.getByTestId('phone-word')).toBeVisible()
    await expect(page.getByText('第 2 章').first()).toBeVisible()
  })
})
