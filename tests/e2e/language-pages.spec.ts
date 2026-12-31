import { DAY, addData, cardRecord, chapterRecord, readData, wordRecord } from './backup-helpers'
import { PHONE_OPTIONS, emulatePhone, openMenu, setBefore } from './phone-helpers'
import { type Page, expect, readWord, test } from './setup'

const NOW = Math.floor(Date.now() / 1000)
const setDict = (page: Page, id: string) => page.addInitScript((id) => localStorage.setItem('currentDict', JSON.stringify(id)), id)
const texts = (page: Page, name: string) => page.getByRole('region', { name: `「${name}」的短文` })

/** Words that were missed days ago, and are due. */
async function addGerman(page: Page) {
  // This visit creates the database.
  await page.goto('/error-book')
  await expect(page.getByText('还没有错词')).toBeVisible()
  const words = ['hallo', 'willkommen', 'der Name']
  await addData(page, {
    wordRecords: words.map((word, i) => wordRecord(word, NOW - 5 * DAY + i, { dict: 'goethe-a1', wrongCount: 1 })),
    chapterRecords: [chapterRecord(NOW - 5 * DAY, [1, 2, 3], { dict: 'goethe-a1', chapter: 6 })],
  })
}

/** Cards that were remembered long ago. */
async function addEnglishCards(page: Page) {
  // This creates the database of the cards.
  await readData(page)
  await addData(page, { cards: ['cancel', 'explosive'].map((word, i) => cardRecord(word, NOW - 30 * DAY + i)) })
}

test.describe('while another language is practiced', () => {
  test.beforeEach(({ page }) => setDict(page, 'goethe-a1'))

  test('the cards lead to the words of that language that are due', async ({ page }) => {
    await addGerman(page)
    await page.goto('/memorize')
    await expect(page.getByRole('heading', { name: '今天有 3 个德语词要复习' })).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/$/)
    // From memory, and of that language.
    await expect.poll(() => readWord(page)).toMatch(/^_+/)
  })

  test('without a word that is due, the cards say how the words come here', async ({ page }) => {
    await page.goto('/memorize')
    await expect(page.getByRole('heading', { name: '今天不用复习德语' })).toBeVisible()
    await page.getByRole('button', { name: '回到练习' }).click()
    await expect.poll(() => readWord(page)).toBe('hallo')
  })

  test('after the review of today, the page says so and has another set', async ({ page }) => {
    await addGerman(page)
    // The review of today had another word, which is done.
    await page.evaluate(() => {
      const day = Math.floor(Date.now() / 86_400_000 - new Date().getTimezoneOffset() / 1440)
      localStorage.setItem('dailyReview', JSON.stringify({ day, words: { de: ['Tag'] }, missing: [] }))
    })
    await page.goto('/memorize')
    await expect(page.getByRole('heading', { name: '今天的德语复习做完了' })).toBeVisible()
    await page.getByRole('button', { name: '再来一组' }).click()
    await expect.poll(() => readWord(page)).toMatch(/^_+/)
  })

  for (const hasStarted of [false, true]) {
    const who = hasStarted ? 'who has begun with the cards before' : 'who has only practiced'
    test(`English cards that are due are one click away for a user ${who}, and the dictionary stays`, async ({ page }) => {
      await setBefore(page, { memorizeConfig: { newPerDay: 10, goal: 'spell', source: 'dict', hasStarted } })
      await addGerman(page)
      await addEnglishCards(page)
      await page.goto('/memorize')
      await expect(page.getByRole('heading', { name: '今天有 3 个德语词要复习' })).toBeVisible()
      await page.getByRole('button', { name: '还有 2 个英语词要复习' }).click()
      await expect(page.getByRole('button', { name: /看答案/ })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect.poll(() => readWord(page)).toBe('hallo')
    })
  }

  test('the texts of the dictionary come first, and the articles say that they are in English', async ({ page }) => {
    await addGerman(page)
    await page.goto('/articles')
    const rows = texts(page, '歌德 A1').getByRole('listitem')
    await expect(rows).toHaveCount(3)
    // The one of the chapter that is done is on top.
    await expect(rows.first()).toContainText('第 7 章')
    await expect(page.getByRole('heading', { name: '英语文章' })).toBeVisible()
    await page.getByRole('button', { name: '全部 10 篇' }).click()
    await expect(rows).toHaveCount(10)
    // The button is gone, and the keys go on from the first new row.
    await expect(rows.nth(3).getByRole('button').first()).toBeFocused()
    await rows.first().getByRole('button').first().click()
    await expect(page.locator('[data-testid="sentence"][aria-current]')).toBeVisible()
    await page.goBack()
    await expect(rows).toHaveCount(10)
  })

  test('the sentences lead back to the words, and the words of the day say that they are in English', async ({ page }) => {
    await page.goto('/sentences')
    await page.getByRole('button', { name: '回到单词' }).click()
    await expect.poll(() => readWord(page)).toBe('hallo')
    await page.goto('/daily-words')
    await expect(page.getByRole('heading', { name: '每日五词（英语）' })).toBeVisible()
  })
})

test('the words of another language are one click away from the English cards', async ({ page }) => {
  await addGerman(page)
  await page.goto('/memorize')
  await page.getByRole('button', { name: '还有 3 个德语词要复习' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect.poll(() => readWord(page)).toMatch(/^_+/)
})

test('a dictionary of code has a review of its own', async ({ page }) => {
  await setDict(page, 'coder')
  await page.goto('/memorize')
  await expect(page.getByRole('heading', { name: '今天不用复习编程' })).toBeVisible()
})

test('the arrow keys lead from the kinds to the articles, past the texts', async ({ page }) => {
  await page.goto('/articles')
  await expect(texts(page, 'CET-4')).toBeVisible()
  await page.getByRole('group', { name: '题材' }).getByRole('button', { name: '诗', exact: true }).click()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('region', { name: '文章库' }).getByRole('listitem').first().getByRole('button')).toBeFocused()
})

test('the cards leave the sounds of Japanese as they are', async ({ page }) => {
  await setDict(page, 'japanese001')
  await page.goto('/')
  const readAccent = () => page.evaluate(() => JSON.parse(localStorage.getItem('pronunciation') ?? '{}').type as string)
  await expect.poll(readAccent).toBe('romaji')
  await page.getByRole('link', { name: '记单词' }).click()
  await expect(page.getByRole('heading', { name: '今天不用复习日语' })).toBeVisible()
  expect(await readAccent()).toBe('romaji')
})

test('an English dictionary has its texts too, and a text from the list leads back to it', async ({ page }) => {
  await page.goto('/articles')
  await expect(page.getByRole('heading', { name: '文章库' })).toBeVisible()
  await texts(page, 'CET-4').getByRole('listitem').first().getByRole('button').first().click()
  await expect(page.locator('[data-testid="sentence"][aria-current]')).toBeVisible()
  await expect(page.getByRole('link', { name: '文章', exact: true })).toHaveAttribute('aria-current', 'true')
  await page.keyboard.press('Escape')
  await expect(texts(page, 'CET-4')).toBeVisible()
})

test('a dictionary without texts has no list of them', async ({ page }) => {
  await setDict(page, 'japanese-hiragana')
  await page.goto('/articles')
  await expect(page.getByRole('heading', { name: '英语文章' })).toBeVisible()
  await expect(page.getByText('的短文')).toHaveCount(0)
})

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)
  test('the words of the day are a row of the menu for another language, and lead it for English', async ({ page }) => {
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true })
    await page.goto('/')
    await openMenu(page)
    await expect(page.getByRole('dialog').getByRole('button', { name: /^每日五词/ })).not.toHaveText('每日五词（英语）')
    await setDict(page, 'goethe-a1')
    await page.reload()
    await openMenu(page)
    await page.getByRole('button', { name: '每日五词（英语）' }).click()
    await expect(page).toHaveURL(/daily-words/)
  })

  test('a text from the list belongs to the articles, and a language without a due word still has its page', async ({ page }) => {
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true })
    await setDict(page, 'goethe-a1')
    await page.goto('/articles')
    await texts(page, '歌德 A1').getByRole('listitem').first().getByRole('button').first().click()
    await expect(page).toHaveURL(/id=/)
    await expect(
      page.getByRole('button', { name: '文章', exact: true }).or(page.getByRole('link', { name: '文章', exact: true })),
    ).toHaveAttribute('aria-current', 'page')
    await openMenu(page)
    await page.getByRole('button', { name: '今日复习' }).click()
    await expect(page.getByRole('heading', { name: '今天不用复习德语' })).toBeVisible()
  })
})
