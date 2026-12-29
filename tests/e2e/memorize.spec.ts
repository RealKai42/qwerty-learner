import type { Data, Row } from './backup-helpers'
import {
  DAY,
  addData,
  cardRecord,
  chooseBackup,
  entry,
  merge,
  mergeButton,
  openData,
  openDevice,
  readData,
  saveBackup,
  undoButton,
  wordRecord,
} from './backup-helpers'
import { PHONE_OPTIONS, emulatePhone, expectToFitPhone, openMenu, readPhoneWord, setBefore, touchKeys } from './phone-helpers'
import { type Page, expect, test } from './setup'

/** The first words of CET-4. */
const WORDS = 'cancel explosive numerous govern analyse discourage resemble remote salary pollution pretend kettle'.split(' ')
const now = () => Math.floor(Date.now() / 1000)
const daysAgo = (days: number) => now() - days * DAY

const word = (page: Page, name: string) => page.getByRole('heading', { name, level: 2, exact: true })
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
const reviewButton = (page: Page, count: number) => button(page, `今日复习 ${count} 词`)
const cards = async (page: Page) => (await readData(page)).cards
const answers = async (page: Page) => (await cards(page)).map(({ word, isRecalled, askedAs }) => [word, isRecalled, askedAs])

/** Opens the page with this data. */
async function openWith(page: Page, data: Partial<Data> = {}, storage: Record<string, unknown> = {}, path = '/memorize') {
  await setBefore(page, { hasSeenReviewIntro: true, ...storage })
  // This visit creates the databases.
  await page.goto('/')
  await expect(page.getByRole('link', { name: '记单词' })).toBeVisible()
  await readData(page)
  if (Object.keys(data).length > 0) await addData(page, data)
  await page.goto(path)
}

const begin = async (page: Page) => {
  await button(page, /^开始/).waitFor()
  await page.keyboard.press('Enter')
}

async function answer(page: Page, name: string, isRecalled: boolean) {
  await expect(word(page, name)).toBeVisible()
  await expect(button(page, /^看答案/)).toBeVisible()
  await page.keyboard.press(' ')
  await page.keyboard.press(isRecalled ? 'j' : 'f')
}

/** The due word is typed from memory now. */
const isAsked = (page: Page) => expect(page.getByText('看着中文，把词打出来')).toBeVisible()

/** Remembered twice, so the word is typed from its meaning. */
const familiar = (name: string, last = 14): Row[] => [cardRecord(name, daysAgo(last + 3)), cardRecord(name, daysAgo(last))]

test('new words: the meaning comes after the thought, and a forgotten word is typed and comes back', async ({ page }) => {
  await openWith(page, {}, { memorizeConfig: { newPerDay: 5, goal: 'spell', source: 'dict', hasStarted: false } })
  await expect(page.getByRole('heading', { name: '今天 5 个词' })).toBeVisible()
  await expect(page.getByText('新词来自「CET-4」')).toBeVisible()
  await begin(page)

  await expect(word(page, 'cancel')).toBeVisible()
  await expect(page.getByText(/I had to cancel the order/)).toBeVisible()
  await expect(page.getByText(/取消/)).toHaveCount(0)
  // No answer before the card is turned.
  await page.keyboard.press('j')
  await expect(word(page, 'cancel')).toBeVisible()
  await page.keyboard.press(' ')
  await expect(page.getByText(/取消，撤销/)).toBeVisible()
  await expect(page.getByText('cancel an order')).toBeVisible()
  await expect(button(page, /想起来了/)).toContainText('3 天后再来')
  await page.keyboard.press('f')

  await expect(page.getByText('照着打一遍，记得更牢')).toBeVisible()
  await page.keyboard.type('cancel', { delay: 30 })
  await answer(page, 'explosive', true)
  await answer(page, 'numerous', true)
  await answer(page, 'govern', true)
  await expect(page.getByText('再来一次')).toBeVisible()
  await expect(word(page, 'cancel')).toBeVisible()
  await page.keyboard.press(' ')
  // The second try does not change when it is back.
  await expect(button(page, /想起来了/)).toContainText('明天再来')
  await page.keyboard.press('j')
  await answer(page, 'analyse', true)

  await expect(page.getByRole('heading', { name: '今天的 5 个词记完了' })).toBeVisible()
  await expect(page.getByText('4 个一次就想起来 · 新词 5 个')).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'cancel' })).toContainText('取消')
  await expect(page.getByText('明天有 1 个词要复习。')).toBeVisible()
  expect(await answers(page)).toEqual([
    ['cancel', false, 'look'],
    ['explosive', true, 'look'],
    ['numerous', true, 'look'],
    ['govern', true, 'look'],
    ['cancel', true, 'look'],
    ['analyse', true, 'look'],
  ])
  // The word that was typed is in the practice, as one that was in view.
  const { wordRecords } = await readData(page)
  expect(wordRecords).toMatchObject([{ word: 'cancel', dict: 'cet4', chapter: -1, wrongCount: 0 }])
  expect(wordRecords[0]).not.toHaveProperty('dictation')

  await page.reload()
  await expect(page.getByRole('heading', { name: '今天的 5 个词记完了' })).toBeVisible()
  await button(page, '再来 10 个').click()
  await expect(page.getByText('1 / 10')).toBeVisible()
  await expect(word(page, 'discourage')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/$/)
})

test('after a break, only the rest is left, and the forgotten word comes first', async ({ page }) => {
  await openWith(page)
  await begin(page)
  await answer(page, 'cancel', true)
  await answer(page, 'explosive', false)
  await expect(page.getByText('照着打一遍')).toBeVisible()
  // Closed before the word is typed.
  await page.reload()
  await expect(page.getByRole('heading', { name: '今天 9 个词' })).toBeVisible()
  await expect(page.getByText('复习 1 个 · 新词 8 个')).toBeVisible()
  await begin(page)
  await answer(page, 'explosive', true)
  await answer(page, 'numerous', true)
})

test('an answer by mistake is taken back', async ({ page }) => {
  await openWith(page)
  await begin(page)
  await answer(page, 'cancel', false)
  await expect(page.getByText('照着打一遍')).toBeVisible()
  await page.keyboard.press('Control+z')
  await expect(button(page, /^撤销/)).toHaveCount(0)
  await answer(page, 'cancel', true)
  await expect(word(page, 'explosive')).toBeVisible()
  await page.keyboard.press('z')
  await answer(page, 'cancel', true)
  await expect(word(page, 'explosive')).toBeVisible()
  // Every answer stays in the database, and the ones that were taken back do not count.
  await expect.poll(async () => (await cards(page)).length).toBe(5)
  await page.reload()
  await expect(page.getByRole('heading', { name: '今天 9 个词' })).toBeVisible()
  await expect(page.getByText('新词 9 个')).toBeVisible()
  await page.clock.setFixedTime(Date.now() + 3 * DAY * 1000)
  await page.reload()
  await expect(page.getByText('复习 1 个 · 新词 10 个')).toBeVisible()
})

test('a word that the user knows well goes away for good, and comes back with undo', async ({ page }) => {
  await openWith(page)
  await begin(page)
  await expect(word(page, 'cancel')).toBeVisible()
  await page.keyboard.press('k')
  await expect(word(page, 'explosive')).toBeVisible()
  expect((await readData(page)).knownWords).toMatchObject([{ name: 'cancel', dict: 'cet4' }])
  await button(page, /^撤销/).click()
  await expect(word(page, 'cancel')).toBeVisible()
  await expect.poll(async () => (await readData(page)).knownWords).toEqual([])
  await button(page, /^早就会了/).click()
  await expect(word(page, 'explosive')).toBeVisible()
  expect(await cards(page)).toEqual([])
  await page.reload()
  await begin(page)
  await expect(word(page, 'explosive')).toBeVisible()
})

test.describe('a familiar word is typed from its meaning', () => {
  test('without anything that tells it, and one slip is free', async ({ page }) => {
    await openWith(page, { cards: familiar('cancel') })
    await expect(page.getByText('复习 1 个 · 新词 10 个')).toBeVisible()
    await page.goto('/')
    await reviewButton(page, 1).click()
    await isAsked(page)
    await expect(page.getByText(/取消，撤销/)).toBeVisible()
    await expect(page.getByText(/我们的钱不够/)).toBeVisible()
    expect(await page.locator('main, #root').first().innerText()).not.toMatch(/cancel/i)
    await expect(page.locator('[aria-label*="cancel" i]')).toHaveCount(0)
    expect(await page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays)).toEqual([])

    await page.keyboard.type('cax', { delay: 30 })
    await page.waitForTimeout(700)
    await page.keyboard.type('cancel', { delay: 30 })
    await expect(page.getByText(/^打对了，\d+ 天后再来$/)).toBeVisible()
    await expect.poll(() => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays)).toEqual(['cancel'])
    expect((await answers(page)).slice(2)).toEqual([['cancel', true, 'spell']])
    // The same as a dictation in a chapter.
    const { wordRecords } = await readData(page)
    expect(wordRecords).toMatchObject([{ word: 'cancel', wrongCount: 1, dictation: 'hideAll', mistakes: { 2: ['x'] } }])
    expect(wordRecords[0].timing).toHaveLength(5)
    await page.keyboard.press(' ')
    await expect(page.getByRole('heading', { name: '今天的 1 个词记完了' })).toBeVisible()
  })

  test('after two mistakes, or with Tab, it is shown, typed, and asked again', async ({ page }) => {
    await openWith(page, { cards: familiar('cancel') })
    await page.goto('/')
    await reviewButton(page, 1).click()
    await isAsked(page)
    await page.keyboard.type('x')
    await page.waitForTimeout(700)
    await page.keyboard.type('x')
    await expect(word(page, 'cancel')).toBeVisible()
    // Saved at once, and not only when the word is typed.
    await expect.poll(() => answers(page)).toContainEqual(['cancel', false, 'spell'])
    await page.waitForTimeout(700)
    await page.keyboard.type('cancel', { delay: 30 })
    await expect(page.getByText('没记住也没关系')).toBeVisible()
    await page.keyboard.press('Enter')

    await isAsked(page)
    await page.keyboard.press('Tab')
    await expect(word(page, 'cancel')).toBeVisible()
    await page.keyboard.type('cancel', { delay: 30 })
    await page.keyboard.press('Enter')
    await isAsked(page)
    await page.keyboard.type('cancel', { delay: 30 })
    await expect(page.getByText(/^打对了/)).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: '今天的 1 个词记完了' })).toBeVisible()
    await expect(page.getByText('0 个一次就想起来')).toBeVisible()
  })

  test('but not for a user who only wants to know the words', async ({ page }) => {
    await openWith(page, { cards: familiar('cancel') })
    await button(page, '记单词设置').click()
    await page.getByRole('radio', { name: '认识' }).click()
    await expect(page.getByText('一直是看英文想意思')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.goto('/')
    await reviewButton(page, 1).click()
    await expect(word(page, 'cancel')).toBeVisible()
  })
})

test('the settings change the words of the day', async ({ page }) => {
  await openWith(page, { wordBook: [entry('kettle', { dict: 'cet4' }), entry('こんにちは', { language: 'ja', dict: 'n5' })] })
  await expect(page.getByRole('heading', { name: '今天 10 个词' })).toBeVisible()
  await button(page, '记单词设置').click()
  await page.getByRole('radio', { name: '20', exact: true }).click()
  await expect(page.getByText('平均每天复习 100 个左右')).toBeVisible()
  await page.getByRole('radio', { name: '生词本' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: '今天 1 个词' })).toBeVisible()
  await button(page, /^开始/).click()
  await answer(page, 'kettle', true)
  await expect(page.getByRole('heading', { name: '今天的 1 个词记完了' })).toBeVisible()
  await button(page, '再来 10 个').click()
  await expect(page.getByText('生词本里没有新的英语单词了')).toBeVisible()
})

test.describe('the practice from before', () => {
  const copied = (name: string, days: number[], more: Row = {}) => days.map((day) => wordRecord(name, daysAgo(day), more))

  test('typing a word in view is no proof, and the dictations keep what they have shown', async ({ page }) => {
    await openWith(page, {
      wordRecords: [
        // The old review called this one learned.
        ...copied('govern', [70, 69, 67, 63, 56, 41, 11]),
        ...copied('salary', [40]),
        ...copied('salary', [20, 17, 3], { dictation: 'hideAll' }),
        ...copied('remote', [10]),
        ...copied('remote', [4], { dictation: 'hideAll', wrongCount: 3 }),
        ...copied('pretend', [0]),
        ...copied('kettle', [2], { dict: 'cet4', wrongCount: 1 }),
      ].sort((a, b) => (a.timeStamp as number) - (b.timeStamp as number)),
    })
    await page.goto('/')
    // `salary` was remembered three times and has time. `pretend` was only met today.
    await expect(reviewButton(page, 3)).toBeVisible()
    await reviewButton(page, 3).click()
    await expect(page).toHaveURL(/\/memorize\?review$/)
    // No new words for a user who has never asked for them.
    await expect(page.getByText('1 / 3')).toBeVisible()
    const order = []
    for (let i = 0; i < 3; i++) {
      const name = (await page.getByRole('heading', { level: 2 }).getAttribute('aria-label')) ?? ''
      order.push(name)
      await answer(page, name, true)
      await expect(word(page, name)).toHaveCount(0)
      // Loading the page again goes on with the rest, still without new words.
      if (i === 0) await page.reload()
    }
    expect(order.sort()).toEqual(['govern', 'kettle', 'remote'])
    await expect(page.getByRole('heading', { name: '今天的 3 个词记完了' })).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/$/)
    await expect(button(page, /^今日复习/)).toHaveCount(0)
    // The practice itself is as it was.
    expect((await readData(page)).wordRecords).toHaveLength(15)
  })

  test('a word from the cards that was typed from memory in a chapter is not asked again on that day', async ({ page }) => {
    const known = (name: string) => cardRecord(name, daysAgo(5))
    await openWith(page, { cards: [known('cancel'), known('remote'), known('salary')] }, {}, '/')
    await expect(reviewButton(page, 3)).toBeVisible()
    await addData(page, {
      wordRecords: [
        wordRecord('cancel', now(), { dictation: 'hideAll' }),
        wordRecord('remote', now(), { dictation: 'hideAll', wrongCount: 3 }),
        // In view, so it says nothing.
        wordRecord('salary', now()),
      ],
    })
    await expect(reviewButton(page, 1)).toBeVisible()
    await reviewButton(page, 1).click()
    await expect(word(page, 'salary')).toBeVisible()
  })

  test('once the user has begun with the cards, the button of the practice has the new words too', async ({ page }) => {
    await openWith(page)
    await begin(page)
    await answer(page, 'cancel', true)
    await page.keyboard.press('Escape')
    await expect(reviewButton(page, 9)).toBeVisible()
  })

  test('new words begin at the chapter of the user', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('currentChapter', '4'))
    await openWith(page)
    await begin(page)
    await expect(page.getByRole('heading', { level: 2 })).toBeVisible()
    const name = await page.getByRole('heading', { level: 2 }).getAttribute('aria-label')
    const list: { name: string }[] = await (await page.request.get('/dicts/CET4_T.json')).json()
    expect(name).toBe(list[80].name)
    expect(WORDS).not.toContain(name)
  })
})

test('a dictionary in another language says so, and the review of its words stays as it was', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('currentDict', '"coder"'))
  await openWith(page, { wordRecords: [wordRecord('python', daysAgo(3), { dict: 'coder' })] })
  await expect(page.getByText('记单词现在只支持英语')).toBeVisible()
  await button(page, '去词库').click()
  await expect(page).toHaveURL(/\/gallery/)
})

test('without a connection, the page says so and tries again', async ({ page }) => {
  await openWith(page)
  await expect(button(page, /^开始/)).toBeVisible()
  let isOffline = true
  await page.route('**/dicts/CET4_T.json', (route) => (isOffline ? route.abort() : route.fallback()))
  await page.goto('/memorize')
  await expect(page.getByText('单词没有加载出来')).toBeVisible()
  isOffline = false
  await button(page, '重试').click()
  await expect(button(page, /^开始/)).toBeVisible()
})

test('the words of the next day come on a page that stayed open', async ({ page }) => {
  await openWith(page, { cards: [cardRecord('cancel', daysAgo(0), { isRecalled: false }), cardRecord('cancel', now() + 1)] })
  await expect(page.getByText('新词 9 个')).toBeVisible()
  await page.clock.setFixedTime(Date.now() + DAY * 1000)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByText('复习 1 个 · 新词 10 个')).toBeVisible()
})

test.describe('the answers are not lost', () => {
  test('when the page was closed before the database had them', async ({ page }) => {
    const left = cardRecord('cancel', daysAgo(1), { isRecalled: false })
    await openWith(page, {}, { unsavedCards: [left] })
    await expect(page.getByText('复习 1 个 · 新词 10 个')).toBeVisible()
    await expect.poll(() => cards(page)).toEqual([left])
    expect(await page.evaluate(() => localStorage.getItem('unsavedCards'))).toBeNull()
  })

  test('when the database takes nothing', async ({ page }) => {
    test.info().annotations.push({ type: 'why', description: 'A full disk, or a browser that blocks the database.' })
    await openWith(page)
    await page.addInitScript(() => {
      if (sessionStorage.getItem('works')) return
      const put = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (...args) {
        if (this.transaction.db.name === 'CardDB') throw new DOMException('full', 'QuotaExceededError')
        return put.apply(this, args)
      }
    })
    await page.reload()
    await begin(page)
    await answer(page, 'cancel', true)
    await expect(page.getByText('浏览器没能存下刚才的记录')).toBeVisible()
    await answer(page, 'explosive', false)
    expect(await cards(page)).toEqual([])
    await page.evaluate(() => sessionStorage.setItem('works', 'true'))
    await page.reload()
    await expect(page.getByText('复习 1 个 · 新词 8 个')).toBeVisible()
    await expect.poll(async () => (await cards(page)).length).toBe(2)
  })

  test('in a backup: what is missing comes, once, and can be taken away again', async ({ browser }) => {
    const other = await openDevice(browser)
    const theirs = [...familiar('cancel'), cardRecord('remote', daysAgo(1), { isRecalled: false })]
    await addData(other, { cards: theirs })
    await openData(other)
    const backup = (await saveBackup(other)) as Awaited<ReturnType<typeof saveBackup>> & { cards?: Row[] }
    expect(backup.cards).toHaveLength(3)

    const own = [cardRecord('salary', daysAgo(2), { isRecalled: false }), theirs[0]]
    const page = await openDevice(browser)
    await addData(page, { cards: own })
    await openData(page)
    await chooseBackup(page, backup)
    await expect(page.getByText('记单词会多 2 条记录。')).toBeVisible()
    await mergeButton(page).click()
    await expect(undoButton(page)).toBeVisible()
    expect(await cards(page)).toHaveLength(4)
    await page.goto('/')
    await expect(reviewButton(page, 3)).toBeVisible()

    await openData(page)
    await chooseBackup(page, backup)
    await expect(page.getByText(/记单词会多/)).toHaveCount(0)
    await page.keyboard.press('Escape')

    const third = await openDevice(browser)
    await addData(third, { cards: own })
    await openData(third)
    await merge(third, backup)
    await undoButton(third).click()
    await expect(undoButton(third)).toHaveCount(0)
    expect((await cards(third)).map(({ id }) => id).sort()).toEqual(own.map(({ id }) => id).sort())
  })

  test('a backup from before the cards can be merged, and one with a broken answer changes nothing', async ({ browser }) => {
    const other = await openDevice(browser)
    await addData(other, { wordRecords: [wordRecord('cancel', daysAgo(5))] })
    await openData(other)
    const { ...backup } = (await saveBackup(other)) as Awaited<ReturnType<typeof saveBackup>> & { cards?: unknown }
    const page = await openDevice(browser)
    await addData(page, { cards: familiar('remote') })
    await openData(page)
    await chooseBackup(page, { ...backup, cards: [{ id: 'x', word: 'cancel' }] } as typeof backup)
    await expect(page.getByText(/^无法读取/)).toBeVisible()
    delete backup.cards
    await merge(page, backup)
    const data = await readData(page)
    expect(data.cards).toHaveLength(2)
    expect(data.wordRecords).toHaveLength(1)
  })
})

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)

  test('the whole card turns, and the forgotten word is typed on the keys of the site', async ({ page }) => {
    await emulatePhone(page)
    await page.setViewportSize({ width: 390, height: 664 })
    await setBefore(page, { hasStartedOnPhone: true, hasSeenReviewIntro: true })
    await page.goto('/')
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
    await addData(page, { cards: familiar('remote') })
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
    await openMenu(page)
    await page.getByRole('dialog').getByRole('button', { name: '记单词' }).click()
    await expect(page.getByText('复习 1 个 · 新词 10 个')).toBeVisible()
    await expectToFitPhone(page)
    await button(page, '开始').click()
    await expect(page.getByText('看着中文，把词打出来')).toBeVisible()
    await expectToFitPhone(page)
    await touchKeys(page, 'remote')
    await expect(page.getByText(/^打对了/)).toBeVisible()
    await expectToFitPhone(page)
    await button(page, '下一个').click()
    await expect(word(page, 'cancel')).toBeVisible()
    await page.getByText(/I had to cancel/).click()
    await expect(page.getByText(/取消，撤销/)).toBeVisible()
    await expectToFitPhone(page)
    await button(page, /没想起来/).click()
    await expect(page.getByText('照着打一遍')).toBeVisible()
    await expectToFitPhone(page)
    await touchKeys(page, 'cancel')
    await expect(word(page, 'explosive')).toBeVisible()
    expect((await readData(page)).wordRecords).toMatchObject([
      { word: 'remote', dictation: 'hideAll', isPhone: true },
      { word: 'cancel', isPhone: true },
    ])
    await button(page, '撤销').click()
    await expect(word(page, 'cancel')).toBeVisible()
  })
  test('when a tablet makes the window narrow, it goes on with the words that are left', async ({ page }) => {
    await page.addInitScript(() => {
      const matchMedia = window.matchMedia.bind(window)
      window.matchMedia = (query) => matchMedia(query === '(pointer: coarse)' ? 'all' : query)
    })
    await page.setViewportSize({ width: 820, height: 1180 })
    await page.goto('/memorize')
    await button(page, /^开始/).tap()
    for (const name of ['cancel', 'explosive']) {
      await expect(word(page, name)).toBeVisible()
      await button(page, /^看答案/).tap()
      await button(page, /^想起来了/).tap()
    }
    await expect(word(page, 'numerous')).toBeVisible()
    await page.setViewportSize({ width: 500, height: 1000 })
    await expect(page.getByRole('link', { name: '记单词' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: '今天 8 个词' })).toBeVisible()
    await button(page, '开始').tap()
    await expect(word(page, 'numerous')).toBeVisible()
    await button(page, '看答案').tap()
    await button(page, /^想起来了/).tap()
    await expect(word(page, 'govern')).toBeVisible()
    expect((await answers(page)).map(([name]) => name)).toEqual(['cancel', 'explosive', 'numerous'])
  })

  test('on its side, the meaning is in view above the keys', async ({ page }) => {
    await emulatePhone(page)
    await page.setViewportSize({ width: 568, height: 300 })
    await setBefore(page, { hasStartedOnPhone: true })
    await page.goto('/memorize')
    await expect(button(page, '开始')).toBeVisible()
    await addData(page, { cards: familiar('cancel') })
    await button(page, '开始').click()
    await expect(page.getByText(/取消，撤销/)).toBeInViewport({ ratio: 1 })
    await touchKeys(page, 'cancel')
    await expect(page.getByText(/^打对了/)).toBeInViewport({ ratio: 1 })
    await button(page, '下一个').click()
    await button(page, '看答案').click()
    await expect(page.getByText(/爆炸的/)).toBeInViewport({ ratio: 1 })
  })

  test('a tablet without a keyboard never asks to type', async ({ page }) => {
    await page.addInitScript(() => {
      const matchMedia = window.matchMedia.bind(window)
      window.matchMedia = (query) => matchMedia(query === '(pointer: coarse)' ? 'all' : query)
    })
    await page.setViewportSize({ width: 820, height: 1180 })
    await page.goto('/memorize')
    await expect(button(page, /^开始/)).toBeVisible()
    await addData(page, { cards: familiar('remote') })
    await button(page, /^开始/).tap()
    await expect(word(page, 'remote')).toBeVisible()
    await button(page, /^看答案/).tap()
    await button(page, /^没想起来/).tap()
    await expect(word(page, 'cancel')).toBeVisible()
  })
})
