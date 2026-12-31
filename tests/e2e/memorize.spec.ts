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
import { choose, dict, words, writeDicts } from './custom-dict-helpers'
import {
  PHONE_OPTIONS,
  emulatePhone,
  expectToFitPhone,
  openMenu,
  readPhoneWord,
  setBefore,
  spokenTexts,
  touchKeys,
  useVoice,
} from './phone-helpers'
import { type Page, expect, test } from './setup'

/** The first words of CET-4. */
const WORDS = 'cancel explosive numerous govern analyse discourage resemble remote salary pollution pretend kettle'.split(' ')
const now = () => Math.floor(Date.now() / 1000)
const daysAgo = (days: number) => now() - days * DAY

const word = (page: Page, name: string) => page.getByRole('heading', { name, level: 2, exact: true })
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
const reviewButton = (page: Page, count: number) => button(page, `今日复习 ${count} 词`)
/** Buttons that have just taken the place of others do not take a click for a moment. */
const PAUSE = 450
async function press(page: Page, name: string | RegExp, how: 'click' | 'tap' = 'click') {
  await expect(button(page, name)).toBeVisible()
  await page.waitForTimeout(PAUSE)
  await button(page, name)[how]()
}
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
const isAsked = async (page: Page) => {
  await expect(page.getByText('看着中文，把词打出来')).toBeVisible()
  // A wrong letter right at the start is one of the word before.
  await page.waitForTimeout(PAUSE)
}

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
  await expect(page.getByText('4 个一次就想起来，第一次记的 5 个')).toBeVisible()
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
  await press(page, '再来 10 个')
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
  await expect(page.getByText('复习 1 个，新词 8 个')).toBeVisible()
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
  await page.waitForTimeout(PAUSE)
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
  await expect(page.getByText('复习 1 个，新词 10 个')).toBeVisible()
})

test('a word that the user knows well goes away for good, and comes back with undo', async ({ page }) => {
  await openWith(page)
  await begin(page)
  await expect(word(page, 'cancel')).toBeVisible()
  await page.waitForTimeout(PAUSE)
  await page.keyboard.press('k')
  await expect(word(page, 'explosive')).toBeVisible()
  expect((await readData(page)).knownWords).toMatchObject([{ name: 'cancel', dict: 'cet4' }])
  await press(page, /^撤销/)
  await expect(word(page, 'cancel')).toBeVisible()
  await expect.poll(async () => (await readData(page)).knownWords).toEqual([])
  await press(page, /^早就会了/)
  await expect(word(page, 'explosive')).toBeVisible()
  expect(await cards(page)).toEqual([])
  await page.reload()
  await begin(page)
  await expect(word(page, 'explosive')).toBeVisible()
})

test.describe('a familiar word is typed from its meaning', () => {
  test('without anything that tells it, and one slip is free', async ({ page }) => {
    await openWith(page, { cards: familiar('cancel') })
    await expect(page.getByText('复习 1 个，新词 10 个')).toBeVisible()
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

test.describe('a key or a click too many', () => {
  test('is no answer: a double click on the button that turns the card', async ({ page }) => {
    await openWith(page)
    await begin(page)
    await expect(button(page, /^看答案/)).toBeVisible()
    await page.waitForTimeout(PAUSE)
    const box = await button(page, /^看答案/).boundingBox()
    if (!box) throw new Error('There is no button')
    const at = [box.x + box.width * 0.7, box.y + box.height / 2] as const
    await page.mouse.click(...at)
    await page.waitForTimeout(110)
    await page.mouse.click(...at)
    await expect(button(page, /^想起来了/)).toBeVisible()
    await page.waitForTimeout(PAUSE)
    expect(await cards(page)).toEqual([])
    await page.mouse.click(...at)
    await expect(word(page, 'explosive')).toBeVisible()
  })

  test('at the end of a word does nothing to the next one', async ({ page }) => {
    await openWith(page)
    await begin(page)
    await expect(word(page, 'cancel')).toBeVisible()
    await page.keyboard.press(' ')
    // Twice, but only the first one is for the card.
    await page.keyboard.press('f')
    await page.keyboard.press('f')
    await expect(page.getByText('照着打一遍')).toBeVisible()
    await page.keyboard.type('cancelkz', { delay: 40 })
    await expect(word(page, 'explosive')).toBeVisible()
    await page.waitForTimeout(PAUSE)
    const { knownWords, wordRecords, cards } = await readData(page)
    expect(knownWords).toEqual([])
    expect(wordRecords).toMatchObject([{ word: 'cancel', wrongCount: 0 }])
    expect(cards).toHaveLength(1)

    await page.keyboard.press('k')
    await expect(page.getByText('「explosive」已标为熟词')).toBeVisible()
  })

  test('the last answer of the day can be taken back', async ({ page }) => {
    await openWith(page, { cards: [cardRecord('remote', daysAgo(4))] }, {}, '/')
    await reviewButton(page, 1).click()
    await answer(page, 'remote', true)
    await expect(page.getByRole('heading', { name: '今天的 1 个词记完了' })).toBeVisible()
    await press(page, '撤销最后一个')
    await answer(page, 'remote', false)
    await page.keyboard.type('remote', { delay: 30 })
    await answer(page, 'remote', true)
    await expect(page.getByText('0 个一次就想起来')).toBeVisible()
  })

  test('the last answer of the extra words can be taken back', async ({ page }) => {
    await openWith(page, {}, { memorizeConfig: { newPerDay: 5, goal: 'spell', source: 'dict', hasStarted: true } })
    await begin(page)
    for (const name of WORDS.slice(0, 5)) await answer(page, name, true)
    await press(page, '再来 10 个')
    for (const name of WORDS.slice(5)) await answer(page, name, true)
    for (let i = WORDS.length - 5; i < 10; i++) {
      await expect(page.getByText(`${i + 1} / 10`)).toBeVisible()
      await page.keyboard.press(' ')
      await page.keyboard.press('j')
    }
    await expect(page.getByRole('heading', { name: '今天的 15 个词记完了' })).toBeVisible()
    const last = (await cards(page)).sort((a, b) => (`${a.id}` < `${b.id}` ? 1 : -1))[0].word as string
    await press(page, '撤销最后一个')
    await expect(page.getByText('1 / 1')).toBeVisible()
    await answer(page, last, true)
    await expect(page.getByRole('heading', { name: '今天的 15 个词记完了' })).toBeVisible()
  })
})

test.describe('the example is read aloud', () => {
  const played = (page: Page) => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays ?? [])
  const speaker = (page: Page) => button(page, '朗读例句')

  test('when the card is turned over, with the key and with the button', async ({ page }) => {
    await useVoice(page)
    await openWith(page)
    await begin(page)
    await expect(speaker(page)).toBeVisible()
    expect(await spokenTexts(page)).toEqual([])
    await page.keyboard.press(' ')
    await expect.poll(() => spokenTexts(page)).toHaveLength(1)
    const [text] = await spokenTexts(page)
    await expect(page.locator('p[lang=en]')).toHaveText(text)

    // The first press ends the reading, and the next one starts it again.
    await page.keyboard.press('s')
    await page.keyboard.press('s')
    await expect.poll(() => spokenTexts(page)).toEqual([text, text])
    await speaker(page).click()
    await speaker(page).click()
    await expect.poll(() => spokenTexts(page)).toEqual([text, text, text])
    // The keys still belong to the card.
    await page.keyboard.press('j')
    await expect(word(page, 'explosive')).toBeVisible()
  })

  test('not by itself when that is off, and never while the word is hidden', async ({ page }) => {
    await useVoice(page)
    await openWith(page, { cards: familiar('cancel') })
    await button(page, '记单词设置').click()
    await page.getByRole('switch', { name: '自动发音' }).click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    // On the same page: the fixture turns the sound on again whenever a page loads.
    await begin(page)
    await isAsked(page)
    await expect(speaker(page)).toHaveCount(0)
    await page.keyboard.type('cancel', { delay: 30 })
    await expect(page.getByText(/^打对了/)).toBeVisible()
    await expect(speaker(page)).toBeVisible()
    await press(page, /^下一个/)
    await expect(word(page, 'explosive')).toBeVisible()
    await expect(speaker(page)).toBeVisible()
    await page.waitForTimeout(PAUSE)
    await page.keyboard.press(' ')
    await expect(button(page, /想起来了/)).toBeVisible()
    await page.waitForTimeout(500)
    expect(await spokenTexts(page)).toEqual([])
    await page.keyboard.press('s')
    await expect.poll(() => spokenTexts(page)).toHaveLength(1)
  })

  test('once the word is typed', async ({ page }) => {
    await useVoice(page)
    await openWith(page, { cards: familiar('cancel') }, {}, '/memorize?review')
    await isAsked(page)
    await page.keyboard.type('cancel', { delay: 30 })
    await expect(page.getByText(/^打对了/)).toBeVisible()
    await expect.poll(() => spokenTexts(page)).toHaveLength(1)
    // The word came first.
    expect(await played(page)).toContain('cancel')
  })

  test('word by word without an English voice', async ({ page }) => {
    await page.addInitScript(() => {
      const synth: SpeechSynthesis = Object.getPrototypeOf(window.speechSynthesis)
      synth.getVoices = () => [{ name: 'Tingting', lang: 'zh-CN', voiceURI: 'Tingting', localService: true, default: true }]
      // Without an audio device, as on the test machines, a sound never ends in Firefox.
      const play = HTMLAudioElement.prototype.play
      HTMLAudioElement.prototype.play = function (this: HTMLAudioElement) {
        if (!this.src.includes('dictvoice') || this.muted) return play.call(this)
        const { __pronPlays } = window as Window & { __pronPlays?: string[] }
        __pronPlays?.push(new URL(this.src).searchParams.get('audio') ?? '')
        setTimeout(() => this.dispatchEvent(new Event('ended')), 100)
        return Promise.resolve()
      }
    })
    await openWith(page)
    await begin(page)
    await expect(speaker(page)).toBeVisible()
    const sentence = (await page.locator('p[lang=en]').textContent()) ?? ''
    await page.keyboard.press(' ')
    const names = sentence.match(/[A-Za-z']+/g)?.map((name) => (name === 'I' ? name : name.toLowerCase()))
    // One after the other, which takes some seconds.
    await expect.poll(async () => (await played(page)).slice(-(names?.length ?? 0)), { timeout: 20_000 }).toEqual(names)
  })
})

test.describe('a new word that the user knows makes room for another one', () => {
  const start = async (page: Page) => {
    await openWith(page, {}, { memorizeConfig: { newPerDay: 5, goal: 'know', source: 'dict', hasStarted: false } })
    await begin(page)
  }
  const know = async (page: Page, name: string) => {
    await expect(word(page, name)).toBeVisible()
    await page.waitForTimeout(PAUSE)
    await page.keyboard.press('k')
  }

  test('also when the user knows all of them', async ({ page }) => {
    await start(page)
    for (const name of WORDS.slice(0, 7)) await know(page, name)
    await expect(page.getByText('1 / 5')).toBeVisible()
    for (const name of WORDS.slice(7, 12)) await answer(page, name, true)
    await expect(page.getByRole('heading', { name: '今天的 5 个词记完了' })).toBeVisible()
    await expect(page.getByText(/共 \d+ 个词，用卡片或默写记过 5\s个，熟词 7 个/)).toBeVisible()
    expect((await answers(page)).map(([name]) => name)).toEqual(WORDS.slice(7, 12))
  })

  test('and the other one goes again with undo', async ({ page }) => {
    await start(page)
    await know(page, WORDS[0])
    await expect(word(page, WORDS[1])).toBeVisible()
    await press(page, /^撤销/)
    for (const name of WORDS.slice(0, 5)) await answer(page, name, true)
    await expect(page.getByRole('heading', { name: '今天的 5 个词记完了' })).toBeVisible()
  })

  test('and it stays when a later answer is taken back', async ({ page }) => {
    await start(page)
    await know(page, WORDS[0])
    await answer(page, WORDS[1], true)
    await expect(word(page, WORDS[2])).toBeVisible()
    await press(page, /^撤销/)
    for (const name of WORDS.slice(1, 6)) await answer(page, name, true)
    await expect(page.getByRole('heading', { name: '今天的 5 个词记完了' })).toBeVisible()
  })
})

test('another dictionary is chosen from the start page, and leads back to it', async ({ page }) => {
  await openWith(page)
  await expect(page.getByText(/共 \d+ 个词，用卡片或默写记过 0\s个，每天 10 个，大约要 \d+ 个月/)).toBeVisible()
  await button(page, '换词典').click()
  await expect(page).toHaveURL(/\/gallery/)
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/memorize$/)

  await button(page, '换词典').click()
  await page
    .getByRole('button', { name: /^CET-6/ })
    .first()
    .click()
  await page
    .getByRole('button', { name: /第 1 章/ })
    .first()
    .click()
  await expect(page).toHaveURL(/\/memorize$/)
  await expect(page.getByText('新词来自「CET-6」')).toBeVisible()
  // The gallery in the sidebar does the same.
  await page.getByRole('link', { name: '词库', exact: true }).click()
  await page
    .getByRole('button', { name: /^CET-4/ })
    .first()
    .click()
  await page
    .getByRole('button', { name: /第 1 章/ })
    .first()
    .click()
  await expect(page).toHaveURL(/\/memorize$/)
  await expect(page.getByText('新词来自「CET-4」')).toBeVisible()
  // The way back is still the one to the practice.
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/$/)
})

test('the dictionary of the cards is chosen, also by who came from the sentences', async ({ page }) => {
  await openWith(page, {}, {}, '/sentences')
  // The page may still load here. Leaving it before is tested in page-loading.spec.ts.
  await expect(page.getByTestId('sentence').first()).toBeVisible()
  await page.getByRole('link', { name: '记单词' }).click()
  await expect(page).toHaveURL(/\/memorize$/)
  await button(page, '换词典').click()
  await page
    .getByRole('button', { name: /^CET-6/ })
    .first()
    .click()
  await page
    .getByRole('button', { name: /第 1 章/ })
    .first()
    .click()
  await expect(page).toHaveURL(/\/memorize$/)
  await expect(page.getByText('新词来自「CET-6」')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/sentences/)
})

test('the gallery also leads back to the cards after a look at the page for an own list', async ({ page }) => {
  await openWith(page)
  const gallery = page.getByRole('link', { name: '词库', exact: true })
  await gallery.click()
  await page.getByRole('link', { name: '导入词库' }).or(button(page, '导入词库')).first().click()
  await expect(page).toHaveURL(/\/import-dict/)
  await gallery.click()
  await expect(page).toHaveURL(/\/gallery/)
  await button(page, /^CET-6/)
    .first()
    .click()
  await button(page, /第 1 章/)
    .first()
    .click()
  await expect(page).toHaveURL(/\/memorize$/)
  await expect(page.getByText('新词来自「CET-6」')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/:\d+\/$/)
})

test('the review of today has its name on the page too, and its words are not called new', async ({ page }) => {
  await openWith(page, { wordRecords: WORDS.slice(0, 3).map((name) => wordRecord(name, daysAgo(3))) }, {}, '/')
  await reviewButton(page, 3).click()
  await expect(page.getByRole('heading', { name: '今日复习', level: 1 })).toBeVisible()
  await expect(page.getByText('练过的词', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: '记单词' }).click()
  await expect(page.getByRole('heading', { name: '记单词', level: 1 })).toBeVisible()
  await expect(page.getByText(/^练过的词 3 个，新词 7 个/)).toBeVisible()
})

test('English cards sound English, also for who practices Japanese, which keeps its sounds', async ({ page, context }) => {
  const sounds: string[] = []
  context.on('request', (request) => request.url().includes('audio=cancel') && sounds.push(request.url()))
  const readAccent = () => page.evaluate(() => JSON.parse(localStorage.getItem('pronunciation') ?? '{}').type as string)
  await page.addInitScript(() => localStorage.setItem('currentDict', '"japanese001"'))
  await openWith(page, { cards: [cardRecord('cancel', daysAgo(5))] }, {}, '/')
  await expect.poll(readAccent).toBe('romaji')
  await page.getByRole('link', { name: '记单词' }).click()
  await begin(page)
  await expect(word(page, 'cancel')).toBeVisible()
  await expect(page.getByText(/^美 \[/)).toBeVisible()
  await expect.poll(() => sounds.length).toBeGreaterThan(0)
  expect(sounds.filter((url) => !url.includes('type=2'))).toEqual([])
  // Another tab may be on the practice, so the setting stays.
  expect(await readAccent()).toBe('romaji')
})

test('a time of many years is not shown', async ({ page }) => {
  await openWith(page, {}, { memorizeConfig: { newPerDay: 5, goal: 'know', source: 'dict', hasStarted: false } })
  await expect(page.getByText(/^共 \d+ 个词，用卡片或默写记过 0\s个$/)).toBeVisible()
})

test('the back of the card saves a word, Space remembers it, and the last page opens the forgotten ones', async ({ page }) => {
  await openWith(page, {}, { memorizeConfig: { newPerDay: 5, goal: 'know', source: 'dict', hasStarted: false } })
  await begin(page)
  await expect(button(page, /收藏|生词本/)).toHaveCount(0)
  await page.keyboard.press(' ')
  await button(page, '加入生词本').click()
  await expect(button(page, '移出生词本')).toBeVisible()
  await expect.poll(async () => (await readData(page)).wordBook).toMatchObject([{ name: 'cancel' }])
  // Who only wants to know the words does not type it.
  await page.keyboard.press('f')
  for (const name of [...WORDS.slice(1, 4), WORDS[0], WORDS[4]]) {
    await expect(word(page, name)).toBeVisible()
    await page.keyboard.press(' ')
    await expect(button(page, /想起来了/)).toBeVisible()
    await page.waitForTimeout(PAUSE)
    await page.keyboard.press(' ')
  }
  await expect(page.getByRole('heading', { name: '今天的 5 个词记完了' })).toBeVisible()
  const durations = (await cards(page)).map(({ duration }) => duration as number)
  expect(durations).toHaveLength(6)
  expect(Math.min(...durations.slice(1))).toBeGreaterThan(PAUSE)

  // One Space too many does not leave the page.
  await page.waitForTimeout(PAUSE)
  await page.keyboard.press(' ')
  await expect(page).toHaveURL(/\/memorize$/)
  await button(page, 'cancel 的详情').click()
  await expect(page.getByRole('dialog')).toContainText('取消')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/\/memorize$/)
})

test('an empty word book says so, and the dictionary is one click away', async ({ page }) => {
  await openWith(page, {}, { memorizeConfig: { newPerDay: 5, goal: 'know', source: 'wordBook', hasStarted: false } })
  await expect(page.getByText('生词本里还没有英语单词')).toBeVisible()
  await press(page, '从词典里选新词')
  await expect(page.getByRole('heading', { name: '今天 5 个词' })).toBeVisible()
})

test.describe('the new words come from where the user says', () => {
  const list = async (page: Page, path: string): Promise<string[]> =>
    (await (await page.request.get(path)).json()).map(({ name }: { name: string }) => name)
  async function readAsked(page: Page, count: number) {
    const asked: string[] = []
    for (let i = 0; i < count; i++) {
      await expect(button(page, /^看答案/)).toBeVisible()
      asked.push((await page.getByRole('heading', { level: 2 }).getAttribute('aria-label')) ?? '')
      await page.keyboard.press(' ')
      await page.keyboard.press('j')
    }
    return asked
  }

  test('the word book, also with hundreds of words from the chapters', async ({ page }) => {
    const names = (await list(page, '/dicts/CET4_T.json')).slice(0, 200)
    const saved = names.slice(0, 12)
    await openWith(
      page,
      { wordRecords: names.map((name, i) => wordRecord(name, daysAgo(3) + i)), wordBook: saved.map((name) => entry(name)) },
      { memorizeConfig: { newPerDay: 10, goal: 'spell', source: 'wordBook', hasStarted: true } },
    )
    await begin(page)
    expect((await readAsked(page, 10)).filter((name) => !saved.includes(name))).toEqual([])
  })

  test('another dictionary than before', async ({ page }) => {
    const names = (await list(page, '/dicts/CET4_T.json')).slice(0, 600)
    await page.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
    await openWith(page, { wordRecords: names.map((name, i) => wordRecord(name, daysAgo(200) + i)) })
    await begin(page)
    const cet6 = new Set(await list(page, '/dicts/CET6_T.json'))
    expect((await readAsked(page, 10)).filter((name) => !cet6.has(name))).toEqual([])
  })

  test('the chapter of the user, also when the chapters are not of one length', async ({ page }) => {
    // Unit 1 has 86 words, so its last section is a short one, and the sixth one is the first of Unit 2.
    const names = await list(page, '/dicts/PEP2019GaoZhong_XuanBi3.json')
    await page.addInitScript(() => {
      localStorage.setItem('currentDict', '"pep-2019-xuanbi3"')
      localStorage.setItem('currentChapter', '5')
    })
    await openWith(page)
    await begin(page)
    expect((await readAsked(page, 3)).map((name) => names.indexOf(name))).toEqual([86, 87, 88])
  })

  test('the chapter of the user in a dictionary of their own', async ({ page }) => {
    await writeDicts(page, { dicts: [dict()], words: words() })
    await choose(page, 1)
    await page.goto('/memorize')
    await begin(page)
    expect(await readAsked(page, 5)).toEqual(['sepsis', 'triage', 'edema', 'biopsy', 'suture'])
  })

  test('the word book, without the words that their dictionary no longer has', async ({ page }) => {
    const gone = Array.from({ length: 12 }, (_, i) => entry(`gone${'abcdefghijkl'[i]}`, { addedAt: 1_700_000_001_000 + i }))
    await openWith(
      page,
      { wordBook: [...gone, entry('kettle'), entry('salary', { addedAt: 1_600_000_000_000 })] },
      { memorizeConfig: { newPerDay: 5, goal: 'spell', source: 'wordBook', hasStarted: true } },
    )
    await expect(page.getByRole('heading', { name: '今天 2 个词' })).toBeVisible()
    await begin(page)
    expect(await readAsked(page, 2)).toEqual(['kettle', 'salary'])
  })
})

test.describe('the statistics know the cards', () => {
  test('a day with cards only is a day of practice', async ({ page }) => {
    const answers = [0, 1, 2].flatMap((day) => WORDS.slice(0, 5).map((name, i) => cardRecord(name, daysAgo(day) - i - 1)))
    await openWith(page, { cards: answers }, {}, '/analysis')
    await expect(page.getByText('一共练了 3 天')).toBeVisible()
    await expect(page.getByText('练过 5 个单词')).toBeVisible()
    await expect(page.getByRole('button', { name: /^在记/ })).toContainText('5')
    await expect(page.getByText('CET-4（复习）')).toBeVisible()
  })

  test('a word that was forgotten and typed in view is not one that is remembered', async ({ page }) => {
    const days = [9, 8, 6, 2]
    await openWith(
      page,
      {
        cards: days.map((day) => cardRecord('cancel', daysAgo(day), { isRecalled: false })),
        wordRecords: days.map((day) => wordRecord('cancel', daysAgo(day) + 5, { chapter: -1 })),
      },
      {},
      '/analysis',
    )
    await expect(page.getByRole('button', { name: /^待巩固/ })).toContainText('1')
    await expect(page.getByRole('button', { name: /^在记/ })).toContainText('0')
  })

  test('a slip in a word that was right on the card does not make it a forgotten one', async ({ page }) => {
    await openWith(page, { cards: familiar('cancel') }, {}, '/memorize?review')
    await isAsked(page)
    await page.keyboard.type('x')
    await page.waitForTimeout(700)
    await page.keyboard.type('cancel', { delay: 30 })
    await expect(page.getByText(/^打对了，\d+ 天后再来$/)).toBeVisible()
    await expect.poll(async () => (await readData(page)).wordRecords).toMatchObject([{ word: 'cancel', wrongCount: 1 }])
    await page.goto('/analysis')
    await expect(page.getByRole('button', { name: /^在记/ })).toContainText('1')
    await expect(page.getByRole('button', { name: /^待巩固/ })).toContainText('0')
  })
})

test('the words that were typed from memory in a chapter today are part of the work of the day', async ({ page }) => {
  const typed = { dictation: 'hideAll' }
  await openWith(page, {
    cards: [cardRecord('remote', daysAgo(4)), cardRecord('salary', daysAgo(4)), cardRecord('pretend', daysAgo(1))],
    wordRecords: [
      ...WORDS.slice(0, 5).map((name) => wordRecord(name, daysAgo(3))),
      // Three that were only copied before, one of them wrong now, one that is due, and one that is not due yet.
      ...['cancel', 'explosive'].map((name) => wordRecord(name, now() - 9, typed)),
      wordRecord('numerous', now() - 8, { ...typed, wrongCount: 5 }),
      wordRecord('remote', now() - 7, typed),
      wordRecord('pretend', now() - 6, typed),
      // In view, so it says nothing.
      wordRecord('govern', now() - 5),
    ],
  })
  await expect(page.getByText('复习 1 个，练过的词 2 个，新词 5 个')).toBeVisible()
})

test('a review that goes on after midnight does not ask for new words', async ({ page }) => {
  const time = (value: string) => new Date(value).getTime() / 1000
  await page.clock.install({ time: new Date('2026-12-28T23:55:00') })
  await openWith(page, { cards: [cardRecord('remote', time('2026-12-24T12:00:00'))] }, {}, '/memorize?review')
  await answer(page, 'remote', false)
  await expect(page.getByText('照着打一遍')).toBeVisible()
  await page.keyboard.type('remote', { delay: 30 })
  await expect(page.getByText('再来一次')).toBeVisible()
  await page.clock.setSystemTime(new Date('2026-12-29T00:05:00'))
  // The keys wait for a moment after the last letter.
  await page.waitForTimeout(PAUSE)
  await answer(page, 'remote', true)
  // It was forgotten the day before, so it is due again.
  await expect(page.getByRole('heading', { name: '今天 1 个词' })).toBeVisible()
  await begin(page)
  await expect(page.getByText('1 / 1')).toBeVisible()
  await answer(page, 'remote', true)
  await expect(page.getByRole('heading', { name: '今天的 1 个词记完了' })).toBeVisible()
})

test('a clock that was a year ahead does not use up the new words', async ({ page }) => {
  const list: { name: string }[] = await (await page.request.get('/dicts/CET4_T.json')).json()
  const future = list.slice(0, 10).map(({ name }, i) => cardRecord(name, now() + 365 * DAY + i))
  await openWith(page, { cards: [cardRecord('remote', daysAgo(2)), ...future, cardRecord(list[60].name, now() - 5)] })
  await expect(page.getByText(/新词 9 个/)).toBeVisible()
})

test('the settings change the words of the day', async ({ page }) => {
  await openWith(page, { wordBook: [entry('kettle', { dict: 'cet4' }), entry('こんにちは', { language: 'ja', dict: 'n5' })] })
  await expect(page.getByRole('heading', { name: '今天 10 个词' })).toBeVisible()
  await button(page, '记单词设置').click()
  await page.getByRole('radio', { name: '20', exact: true }).click()
  await expect(page.getByText('两个月后每天复习 120 个左右')).toBeVisible()
  await page.getByRole('radio', { name: '生词本' }).click()
  await page.keyboard.press('Escape')
  // Until it is gone, the keys are for the dialog.
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '今天 1 个词' })).toBeVisible()
  await button(page, /^开始/).click()
  await answer(page, 'kettle', true)
  await expect(page.getByRole('heading', { name: '今天的 1 个词记完了' })).toBeVisible()
  await press(page, '再来 10 个')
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

  test('new words alone are no review, also when the user has begun with the cards', async ({ page }) => {
    await openWith(page)
    await begin(page)
    await expect(word(page, 'cancel')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByText('按任意键开始')).toBeVisible()
    // Longer than the count takes.
    await page.waitForTimeout(1000)
    await expect(button(page, /^今日复习/)).toHaveCount(0)
    await page.goto('/memorize')
    await expect(page.getByRole('heading', { name: '今天 10 个词' })).toBeVisible()
  })

  test('once the user has begun with the cards, the review has the new words too, and says so', async ({ page }) => {
    const memorizeConfig = { newPerDay: 10, goal: 'spell', source: 'dict', hasStarted: true }
    await openWith(page, { cards: [cardRecord('remote', daysAgo(4))] }, { memorizeConfig }, '/')
    await reviewButton(page, 11).hover()
    await expect(page.getByRole('tooltip')).toContainText('今天要记 11 个，其中新词 10 个')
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
  await press(page, '去词库')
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
  await expect(page.getByText('复习 1 个，新词 10 个')).toBeVisible()
})

test.describe('the answers are not lost', () => {
  test('when the page was closed before the database had them', async ({ page }) => {
    const left = cardRecord('cancel', daysAgo(1), { isRecalled: false })
    await openWith(page, {}, { unsavedCards: [left] })
    await expect(page.getByText('复习 1 个，新词 10 个')).toBeVisible()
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
    await expect(page.getByText('复习 1 个，新词 8 个')).toBeVisible()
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

  test('a merge that was taken back is not in the next backup, also when another one brought as many answers', async ({ browser }) => {
    const page = await openDevice(browser)
    const own = cardRecord('salary', daysAgo(9))
    await addData(page, { cards: [own] })
    await openData(page)
    const save = async () => (await saveBackup(page)) as Awaited<ReturnType<typeof saveBackup>> & { cards: Row[] }
    const backup = await save()
    const wrong = cardRecord('cancel', daysAgo(1))
    const right = cardRecord('remote', daysAgo(3))
    await merge(page, { ...backup, cards: [wrong] } as typeof backup)
    expect((await save()).cards).toEqual([own, wrong])
    await undoButton(page).click()
    await expect(undoButton(page)).toHaveCount(0)
    await merge(page, { ...backup, cards: [right] } as typeof backup)
    expect((await save()).cards).toEqual([own, right])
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

/** Enough records for a reminder to save them, all of today, so that they are not asked. */
const manyRecords = () => Array.from({ length: 250 }, () => wordRecord('cancel', now()))
const oneDue = () => ({ cards: [cardRecord('remote', daysAgo(4))], wordRecords: manyRecords() })
const RECORDS_REMINDER = /你的 [\d,]+ 条练习记录/

test('the end of the cards reminds of a backup as the other results do, but not who only comes back to the page', async ({ page }) => {
  // As in the browsers that can't save to a folder.
  await page.addInitScript(() => delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker)
  await openWith(page, oneDue(), {}, '/')
  await reviewButton(page, 1).click()
  await answer(page, 'remote', true)
  await expect(page.getByRole('heading', { name: '今天的 1 个词记完了' })).toBeVisible()
  await expect(page.getByText(RECORDS_REMINDER)).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: '今天的 1 个词记完了' })).toBeVisible()
  await page.waitForTimeout(1000)
  await expect(page.getByText(RECORDS_REMINDER)).toHaveCount(0)
})

test.describe('on an iPhone', () => {
  test.use({
    ...PHONE_OPTIONS,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
  })

  test('the end of the cards has the tips of the other results, and the weekly backup can be turned off again', async ({ page }) => {
    await emulatePhone(page)
    await page.addInitScript(() => delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker)
    await setBefore(page, { hasStartedOnPhone: true, hasSeenReviewIntro: true })
    await page.goto('/')
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
    await addData(page, oneDue())
    await page.goto('/memorize?review')
    await press(page, /^看答案/)
    await press(page, /^想起来了/)
    await expect(page.getByRole('heading', { name: '今天的 1 个词记完了' })).toBeVisible()
    await expect(page.getByText('把网站加到主屏幕，记录不会被清掉')).toBeVisible()
    await expect(page.getByText(RECORDS_REMINDER)).toBeVisible()
    await expectToFitPhone(page)
    const download = page.waitForEvent('download')
    await button(page, '开启').click()
    await download
    await expect(page.getByText(/^已开启，以后每周最多一份/)).toBeVisible()

    await page.goto('/settings#data')
    const weekly = page.getByRole('switch', { name: '每周自动下载一份备份' })
    await expect(weekly).toBeChecked()
    await weekly.click()
    await expect(weekly).not.toBeChecked()
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('backupInfo') ?? '{}').isAutoDownload)).toBe(false)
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
    await expect(page.getByText('复习 1 个，新词 10 个')).toBeVisible()
    await expectToFitPhone(page)
    await button(page, '开始').click()
    await expect(page.getByText('看着中文，把词打出来')).toBeVisible()
    await expectToFitPhone(page)
    await touchKeys(page, 'remote')
    await expect(page.getByText(/^打对了/)).toBeVisible()
    await expectToFitPhone(page)
    await press(page, '下一个')
    await expect(word(page, 'cancel')).toBeVisible()
    await page.waitForTimeout(PAUSE)
    await page.getByText(/I had to cancel/).click()
    await expect(page.getByText(/取消，撤销/)).toBeVisible()
    await expectToFitPhone(page)
    await press(page, /没想起来/)
    await expect(page.getByText('照着打一遍')).toBeVisible()
    await expectToFitPhone(page)
    await touchKeys(page, 'cancel')
    await expect(word(page, 'explosive')).toBeVisible()
    expect((await readData(page)).wordRecords).toMatchObject([
      { word: 'remote', dictation: 'hideAll', isPhone: true },
      { word: 'cancel', isPhone: true },
    ])
    await press(page, '撤销')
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
      await press(page, /^看答案/, 'tap')
      await press(page, /^想起来了/, 'tap')
    }
    await expect(word(page, 'numerous')).toBeVisible()
    await page.setViewportSize({ width: 500, height: 1000 })
    await expect(page.getByRole('link', { name: '记单词' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: '今天 8 个词' })).toBeVisible()
    await button(page, '开始').tap()
    await expect(word(page, 'numerous')).toBeVisible()
    await press(page, '看答案', 'tap')
    await press(page, /^想起来了/, 'tap')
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
    await press(page, '下一个')
    await press(page, '看答案')
    await expect(page.getByText(/爆炸的/).first()).toBeInViewport({ ratio: 1 })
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
    await press(page, /^看答案/, 'tap')
    await press(page, /^没想起来/, 'tap')
    await expect(word(page, 'cancel')).toBeVisible()
  })
})

test.describe('the learned words', () => {
  const list = (page: Page) => page.getByRole('list', { name: '背过的词' }).getByRole('listitem')
  const link = (page: Page) => page.getByRole('link', { name: '背过的词' })
  const search = (page: Page) => page.getByRole('searchbox', { name: '搜索单词或释义' })
  /** Due since long ago, due tomorrow, and in some days. */
  const learned = () => [
    cardRecord('govern', daysAgo(1), { isRecalled: false }),
    cardRecord('cancel', daysAgo(30)),
    cardRecord('explosive', daysAgo(0)),
    cardRecord('numerous', daysAgo(0), { isRecalled: false }),
    cardRecord('numerous', daysAgo(0) + 1),
  ]

  test('there is no way to an empty list', async ({ page }) => {
    await openWith(page)
    await expect(button(page, /^开始/)).toBeVisible()
    await expect(link(page)).toHaveCount(0)
    await page.goto('/learned-words')
    await expect(page.getByText('还没有背过的词')).toBeVisible()
    await button(page, '去记单词').click()
    await expect(button(page, /^开始/)).toBeVisible()
  })

  test('each one says when it comes back, and the way leads back to the cards and to the practice', async ({ page }) => {
    await openWith(page, { cards: learned() })
    await link(page).click()
    await expect(page).toHaveURL(/learned-words$/)
    await expect(page).toHaveTitle(/背过的词/)
    await expect(list(page)).toHaveCount(4)
    await expect(list(page).nth(0)).toContainText('该复习了')
    await expect(list(page).nth(1)).toContainText('该复习了')
    await expect(list(page).nth(2)).toContainText(/numerous.*众多的.*明天/s)
    await expect(list(page).nth(3)).toContainText(/explosive.*\d 天后/s)
    await expect(page.getByRole('link', { name: '记单词' })).toHaveAttribute('aria-current', 'true')

    // Only the window closes at first.
    await button(page, 'numerous 的详情').click()
    await expect(page.getByRole('dialog', { name: 'numerous 的详情' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(list(page)).toHaveCount(4)
    await page.reload()
    await expect(list(page)).toHaveCount(4)
    await page.keyboard.press('Escape')
    await expect(button(page, /^开始/)).toBeVisible()
    await expect(page).toHaveURL(/memorize$/)
  })

  test('a search finds a word or a meaning, and Esc empties it before it leaves', async ({ page }) => {
    await openWith(page, { cards: learned() })
    await link(page).click()
    await expect(list(page)).toHaveCount(4)
    await search(page).fill('Expl')
    await expect(list(page)).toHaveCount(1)
    await expect(page.getByRole('status').filter({ hasText: '找到 1 个' })).toBeVisible()
    await search(page).fill('取消')
    await expect(list(page)).toHaveText(/cancel/)
    await search(page).fill('zzz')
    await expect(page.getByText('没有找到「zzz」')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(search(page)).toHaveValue('')
    await expect(list(page)).toHaveCount(4)
    await page.keyboard.press('Escape')
    await expect(button(page, /^开始/)).toBeVisible()
  })

  test('what is typed into the search stays when the meanings arrive in the middle of it', async ({ page }) => {
    // They come after the letters are in the field, and before the page hears of them. In WebKit, that happens by itself now and then.
    await page.addInitScript(() => {
      const { json } = Response.prototype
      let arrive: (() => void) | undefined
      Response.prototype.json = async function () {
        const data = await json.call(this)
        if (location.pathname.endsWith('/learned-words')) await new Promise<void>((resolve) => (arrive = resolve))
        return data
      }
      window.addEventListener('input', () => arrive?.(), true)
      Object.assign(window, { __isWaiting: () => !!arrive })
    })
    await openWith(page, { cards: learned() }, {}, '/learned-words')
    await expect(list(page)).toHaveCount(4)
    await page.waitForFunction(() => (window as unknown as { __isWaiting: () => boolean }).__isWaiting())
    await search(page).fill('Expl')
    await expect(list(page)).toHaveCount(1)
    await expect(list(page)).toContainText('爆')
    await expect(search(page)).toHaveValue('Expl')
  })

  test('without a connection to the dictionary, the words and the days are there', async ({ page }) => {
    await openWith(page, { cards: learned() })
    await expect(link(page)).toBeVisible()
    await page.route(/dicts\/CET4/, (route) => route.abort())
    await link(page).click()
    await expect(list(page)).toHaveCount(4)
    await expect(list(page).nth(2)).toContainText(/numerous.*明天/s)
  })

  test('a word that is opened before its dictionary is there gets its meaning when it arrives', async ({ page }) => {
    await openWith(page, { cards: learned() })
    await expect(link(page)).toBeVisible()
    let arrive = () => undefined as void
    const isThere = new Promise<void>((resolve) => (arrive = resolve))
    await page.route(/dicts\/CET4/, async (route) => {
      await isThere
      await route.fallback()
    })
    await page.goto('/learned-words')
    await button(page, 'numerous 的详情').click()
    const dialog = page.getByRole('dialog', { name: 'numerous 的详情' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText(/众多的/)).toHaveCount(0)
    arrive()
    await expect(dialog.getByText(/众多的/)).toBeVisible()
    await expect(dialog.getByText(/^[美英] \[.+\]/)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(list(page).nth(2)).toContainText('众多的')
  })

  test('known words are not in the list, and the last cards of the day lead to it', async ({ page }) => {
    await openWith(page, { cards: familiar('cancel'), knownWords: [entry('cancel')] })
    await expect(button(page, /^开始/)).toBeVisible()
    await expect(link(page)).toHaveCount(0)
    await openWith(page, { cards: learned() }, {}, '/memorize?review')
    await answer(page, 'govern', true)
    await expect(page.getByRole('heading', { name: '今天的 3 个词记完了' })).toBeVisible()
    await link(page).click()
    await expect(list(page)).toHaveCount(3)
    await expect(list(page).filter({ hasText: 'cancel' })).toHaveCount(0)
    await page.goBack()
    await expect(page.getByRole('heading', { name: '今天的 3 个词记完了' })).toBeVisible()
  })

  test.describe('on a phone', () => {
    test.use(PHONE_OPTIONS)
    test('the list fits, and has pages', async ({ page }) => {
      await emulatePhone(page)
      await setBefore(page, { hasStartedOnPhone: true })
      await page.goto('/memorize')
      await expect(button(page, '开始')).toBeVisible()
      const names = await page.evaluate(async () =>
        (await (await fetch('/dicts/CET4_T.json')).json()).map(({ name }: { name: string }) => name),
      )
      await addData(page, { cards: names.slice(0, 45).map((name: string, i: number) => cardRecord(name, daysAgo(i % 9))) })
      await page.reload()
      await link(page).tap()
      await expect(list(page)).toHaveCount(20)
      await expectToFitPhone(page)
      await button(page, '下一页').tap()
      await button(page, '下一页').tap()
      await expect(list(page)).toHaveCount(5)
      await list(page).first().getByRole('button').first().tap()
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.goBack()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(list(page)).toHaveCount(5)
      await button(page, '返回记单词').tap()
      await expect(button(page, '开始')).toBeVisible()
    })
  })
})

test.describe('a word with several meanings', () => {
  const senses = (page: Page) => page.getByRole('list', { name: '常用意思' }).getByRole('listitem')

  test('has a sentence for each of them on the back, with the one of the front among them', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 640 })
    await useVoice(page)
    await openWith(page, { cards: [cardRecord('commission', daysAgo(30))] }, {}, '/memorize?review')
    await expect(word(page, 'commission')).toBeVisible()
    const front = page.locator('p[lang=en]')
    await expect(front).toHaveCount(1)
    const sentence = (await front.textContent()) ?? ''
    // The meanings would be the answer.
    await expect(senses(page)).toHaveCount(0)

    await page.keyboard.press(' ')
    await expect(senses(page)).toHaveCount(3)
    await expect(senses(page).nth(0)).toContainText('委员会')
    await expect(senses(page).nth(1)).toContainText('佣金')
    await expect(senses(page).filter({ hasText: 'AI 生成' }).first()).toBeVisible()
    await expect(page.locator('p[lang=en]')).toHaveCount(3)
    await expect(page.getByRole('button', { name: '朗读例句' })).toHaveCount(1)
    await expect(senses(page).filter({ has: page.getByRole('button', { name: '朗读例句' }) })).toContainText(sentence.trim())
    await expect.poll(() => spokenTexts(page)).toEqual([sentence.trim()])

    // It is longer than this window, and the arrow keys show the rest.
    await expect(senses(page).last()).not.toBeInViewport({ ratio: 1 })
    for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowDown')
    await expect(senses(page).last()).toBeInViewport({ ratio: 1 })
    await page.waitForTimeout(PAUSE)
    await page.keyboard.press('f')
    // The word is copied with one sentence, from the top of the card.
    await expect(page.getByText('照着打一遍，记得更牢')).toBeInViewport()
    await expect(senses(page)).toHaveCount(0)
  })

  test('has the sentence of the front while they do not load, and a word with one meaning always', async ({ page }) => {
    await page.route(/\/senses\//, (route) => route.abort())
    await openWith(page, { cards: [cardRecord('commission', daysAgo(30))] }, {}, '/memorize?review')
    await expect(word(page, 'commission')).toBeVisible()
    await page.keyboard.press(' ')
    await expect(button(page, /^想起来了/)).toBeVisible()
    await expect(page.locator('p[lang=en]')).toHaveCount(1)
    await expect(senses(page)).toHaveCount(0)
    await page.unroute(/\/senses\//)
    await openWith(page, { cards: [cardRecord('cancel', daysAgo(40))] })
    await button(page, /^开始/).click()
    await expect(word(page, 'cancel')).toBeVisible()
    await page.waitForTimeout(PAUSE)
    await page.keyboard.press(' ')
    await expect(button(page, /^想起来了/)).toBeVisible()
    await expect(page.locator('p[lang=en]')).toHaveCount(1)
  })

  test.describe('on a phone', () => {
    test.use(PHONE_OPTIONS)
    test('they fit, and scroll above the buttons', async ({ page }) => {
      await emulatePhone(page)
      await setBefore(page, { hasStartedOnPhone: true })
      await page.goto('/memorize')
      await expect(button(page, '开始')).toBeVisible()
      await addData(page, { cards: [cardRecord('commission', daysAgo(30))] })
      await page.goto('/memorize?review')
      await expect(word(page, 'commission')).toBeVisible()
      await press(page, '看答案', 'tap')
      await expect(senses(page)).toHaveCount(3)
      await expectToFitPhone(page)
      await senses(page).last().scrollIntoViewIfNeeded()
      // The browser scrolls by whole pixels.
      await expect(senses(page).last()).toBeInViewport({ ratio: 0.95 })
      await expect(button(page, /^想起来了/)).toBeInViewport({ ratio: 1 })
    })
  })
})
