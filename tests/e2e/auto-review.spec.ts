import { readData, readTable } from './backup-helpers'
import { PHONE_OPTIONS, emulatePhone, touchKeys, typePhoneWord } from './phone-helpers'
import { type Page, expect, readWord, test, typeMistake } from './setup'

/** The first letters differ from those of the word before, so a letter for the wrong word is a mistake. */
const CHAPTER = ['cancel', 'remote', 'salary', 'kettle']
const EARLIER = ['banner', 'dinner', 'factor', 'garden', 'hammer', 'island', 'jacket', 'ladder', 'market', 'number', 'orange', 'pencil']
const REST = ['quarter', 'rabbit', 'silver', 'tunnel', 'uncle', 'velvet', 'window', 'yellow']
const FIRST = [...EARLIER, ...REST]

type Row = { word: string; dict: string; chapter: number; wrongCount: number; dictation?: string; isPeeked?: boolean }

const result = (page: Page) => page.getByRole('region', { name: '练习结果' })
const switchButton = (page: Page) => page.getByRole('button', { name: '自动复习', exact: true })
const readStorage = (page: Page, key: string) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), key)
const meaning = (page: Page, word: string) => page.locator('span.text-center.font-sans.max-w-4xl').getByText(`${word} 的释义`)

type Options = {
  chapter?: number
  config?: { isOpen: boolean | null; isTipDue: boolean }
  words?: string[]
  storage?: Record<string, unknown>
}

/** The second chapter has only the words of `CHAPTER`, as the dictionary has sections of its own. */
async function prepare(
  page: Page,
  { chapter = 0, config = { isOpen: true, isTipDue: false }, words = CHAPTER, storage = {} }: Options = {},
) {
  await page.addInitScript(
    ({ chapter, config, storage }) => {
      const store = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value))
      store('autoReview', config)
      if (sessionStorage.getItem('prepared')) {
        localStorage.setItem('currentDict', sessionStorage.getItem('dict') ?? '"cet6"')
        localStorage.setItem('currentChapter', sessionStorage.getItem('chapter') ?? '0')
        return
      }
      sessionStorage.setItem('prepared', 'true')
      sessionStorage.setItem('chapter', `${chapter}`)
      store('currentDict', 'cet6')
      store('currentChapter', chapter)
      store('wordCompletionPauseConfig', { isOpen: false, isOpenPronunciation: true, duration: 600 })
      Object.entries(storage).forEach(([key, value]) => store(key, value))
    },
    { chapter, config, storage },
  )
  const toWords = (names: string[]) => names.map((name) => ({ name, trans: [`${name} 的释义`], usphone: '', ukphone: '' }))
  await page.route(/\/dicts\/CET6_T\.json$/, (route) => route.fulfill({ json: toWords(words) }))
  // The words from earlier are from another dictionary.
  await page.route(/\/dicts\/CET4_T\.json$/, (route) => route.fulfill({ json: toWords(FIRST) }))
}

const secondsAgo = (days: number) => Math.floor(Date.now() / 1000) - days * 86_400

/** `due` was typed from memory a while ago, `met` was only copied, and `heard` was also spelled from its sound. */
async function seed(page: Page, { due = [], met = [], heard = [] }: { due?: string[]; met?: string[]; heard?: string[] }) {
  const row = (word: string, days: number, dictation?: string) => ({
    word,
    dict: 'cet4',
    chapter: 0,
    timeStamp: secondsAgo(days),
    timing: [100, 100],
    wrongCount: 0,
    mistakes: {},
    ...(dictation && { dictation }),
  })
  const rows = [
    ...due.flatMap((word) => [row(word, 40), row(word, 30, 'hideAll')]),
    ...met.map((word) => row(word, 3)),
    ...heard.flatMap((word) => [
      row(word, 4),
      ...[3, 1].map((days) => ({ ...row(word, days, 'hideAll'), wrongCount: 1, isListening: true })),
    ]),
  ]
  await page.goto('/')
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.evaluate(
    (rows) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('wordRecords', 'readwrite')
          rows.forEach((row) => transaction.objectStore('wordRecords').add(row))
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
    rows,
  )
  await page.reload()
}

async function start(page: Page, first = CHAPTER[0]) {
  await expect.poll(() => readWord(page)).toBe(first)
  // The words from earlier are loaded in the background. A chapter of 4 words can be over before that.
  await page.waitForTimeout(1200)
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
}

async function typeChapter(page: Page, words = CHAPTER, wrong: string[] = []) {
  for (const word of words) {
    await expect.poll(() => readWord(page)).toBe(word)
    if (wrong.includes(word)) await typeMistake(page, '9')
    await page.keyboard.type(word, { delay: 20 })
  }
}

async function typeReview(page: Page, words: string[]) {
  for (const word of words) {
    await expect(meaning(page, word)).toBeVisible()
    await page.keyboard.type(word, { delay: 20 })
  }
}

test('the words from earlier follow a chapter, and the results come once, after them', async ({ page }) => {
  await prepare(page)
  await seed(page, { due: ['banner'], met: ['dinner', 'factor'] })
  await start(page)
  await typeChapter(page, CHAPTER, ['remote'])

  // The missed word, the one that is due, and the ones that were only copied.
  await expect(page.getByText('第 1 章的新词打完了，接着复习 4 个词，看中文打出来。')).toBeVisible()
  await expect(result(page)).toBeHidden()
  await expect(meaning(page, 'remote')).toBeVisible()
  expect(await readWord(page)).not.toContain('r')
  await typeReview(page, ['remote', 'banner'])
  // One wrong key is a slip of the finger, and two show the word.
  await expect(meaning(page, 'dinner').or(meaning(page, 'factor'))).toBeVisible()
  const first = (await meaning(page, 'dinner').isVisible()) ? 'dinner' : 'factor'
  await typeMistake(page, '9')
  expect(await readWord(page)).not.toBe(first)
  await typeMistake(page, '9')
  await expect.poll(() => readWord(page)).toBe(first)
  await typeReview(page, [first, first === 'dinner' ? 'factor' : 'dinner'])

  await expect(result(page)).toBeVisible()
  // The accuracy is the one of the chapter: 25 letters and one mistake.
  await expect(result(page).getByText('复习 4 个，想起 3 个，没想起来的明天再来，今天的复习做完了')).toBeVisible()
  await expect(result(page).getByRole('region', { name: '没想起来的词' }).getByRole('listitem')).toHaveCount(1)
  await expect(result(page).getByRole('button', { name: '再练这 1 个词' })).toBeVisible()

  const rows = await readTable<Row>(page, 'wordRecords')
  const typed = rows.slice(-8)
  expect(typed.map(({ word, dict, chapter, dictation }) => [word, dict, chapter, dictation]).slice(0, 6)).toEqual([
    ['cancel', 'cet6', 0, undefined],
    ['remote', 'cet6', 0, undefined],
    ['salary', 'cet6', 0, undefined],
    ['kettle', 'cet6', 0, undefined],
    ['remote', 'cet6', -1, 'hideAll'],
    ['banner', 'cet4', -1, 'hideAll'],
  ])
  const chapters = await readTable<{ chapter: number; wordCount: number; wordRecordIds: number[] }>(page, 'chapterRecords')
  expect(chapters).toHaveLength(1)
  expect(chapters[0]).toMatchObject({ chapter: 0, wordCount: 4 })
  expect(chapters[0].wordRecordIds).toHaveLength(4)
})

test('a word that was missed in the chapter and again after it is listed once', async ({ page }) => {
  await prepare(page)
  await page.goto('/')
  await start(page)
  await typeChapter(page, CHAPTER, ['remote'])
  await expect(meaning(page, 'remote')).toBeVisible()
  await page.waitForTimeout(500)
  for (let i = 0; i < 2; i += 1) await typeMistake(page, '9')
  await typeReview(page, ['remote'])
  await expect(result(page).getByText('复习 1 个，想起 0 个，没想起来的明天再来')).toBeVisible()
  await expect(result(page).getByText('remote', { exact: true })).toHaveCount(1)
  await expect(result(page).getByRole('region', { name: '没想起来的词' })).toHaveCount(0)
})

test('a word that was only spelled from its sound is still asked by its meaning', async ({ page }) => {
  await prepare(page)
  await seed(page, { heard: ['dinner'] })
  await start(page)
  await typeChapter(page)
  await expect(page.getByText('第 1 章的新词打完了，接着复习 1 个词，看中文打出来。')).toBeVisible()
  await typeReview(page, ['dinner'])
  await expect(result(page).getByText('复习 1 个，全想起来了')).toBeVisible()
})

test('without a word to review, a chapter ends as always', async ({ page }) => {
  await prepare(page)
  await page.goto('/')
  await start(page)
  await typeChapter(page)
  await expect(result(page)).toBeVisible()
  await expect(result(page).getByText(/复习/)).toBeHidden()
})

test('on the first day, the missed words come once more', async ({ page }) => {
  await prepare(page)
  await page.goto('/')
  await start(page)
  await typeChapter(page, CHAPTER, ['cancel', 'kettle'])
  await expect(page.getByText('第 1 章的新词打完了，把没记牢的 2 个再打一遍，看中文打出来。')).toBeVisible()
  await typeReview(page, ['cancel', 'kettle'])
  await expect(result(page).getByText('复习 2 个，全想起来了')).toBeVisible()
})

test('typing on at full speed loses no letter, and the last letters of the chapter are no mistake', async ({ page }) => {
  await prepare(page)
  await seed(page, { due: ['banner'] })
  await start(page)
  await typeChapter(page, CHAPTER.slice(0, 3))
  await expect.poll(() => readWord(page)).toBe('kettle')
  // The finger bounces on the last letter.
  await page.keyboard.type('kettleebanner', { delay: 0 })
  await expect(result(page).getByText('复习 1 个，全想起来了')).toBeVisible()
  expect((await readTable<Row>(page, 'wordRecords')).slice(-1)[0]).toMatchObject({ word: 'banner', wrongCount: 0 })
})

test('10 words come at most, and Enter opens the next chapter with other ones', async ({ page }) => {
  await prepare(page, { words: [...FIRST.map((word) => `${word}s`), ...CHAPTER, 'zebra'], chapter: 1 })
  await seed(page, { due: EARLIER })
  await start(page)
  await typeChapter(page, [...CHAPTER, 'zebra'])
  await expect(page.getByText('第 2 章的新词打完了，接着复习 10 个词，看中文打出来。')).toBeVisible()
  await page.getByRole('button', { name: /单词列表/ }).click()
  const list = page.getByRole('dialog')
  await expect(list.getByText('CET-6 第 2 章，复习')).toBeVisible()
  await expect(list.getByRole('listitem')).toHaveCount(10)
  // The list does not give the words away.
  await expect(list.getByText('banner', { exact: true })).toBeHidden()
})

test('a refresh in the review goes on with the next chapter, whose end brings the words again', async ({ page }) => {
  await prepare(page, { words: [...FIRST, ...CHAPTER].slice(0, 24), chapter: 0, storage: {} })
  await seed(page, { due: [] })
  await start(page, FIRST[0])
  await typeChapter(page, FIRST, ['banner'])
  await expect(meaning(page, 'banner')).toBeVisible()
  await page.evaluate(() => sessionStorage.setItem('chapter', localStorage.getItem('currentChapter') ?? ''))
  await page.goto('/gallery')
  await expect.poll(() => readStorage(page, 'currentChapter')).toBe(1)
})

test('turning it off in the middle shows the results at once, and it stays off', async ({ page }) => {
  await prepare(page)
  await seed(page, { due: ['banner', 'dinner'] })
  await start(page)
  await typeChapter(page)
  await expect(page.getByText(/接着复习 2 个词/)).toBeVisible()
  await switchButton(page).click()
  await expect(result(page)).toBeVisible()
  await expect(result(page).getByText(/复习/)).toBeHidden()
  // The next time, the chapter ends as before.
  await page.waitForTimeout(700)
  await page.keyboard.press('Space')
  await typeChapter(page)
  await expect(result(page)).toBeVisible()
  expect(await readTable(page, 'chapterRecords')).toHaveLength(2)
})

test('the switch says what a click has done, for a moment', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  const on = page.getByText('自动复习已打开，每章后面接着复习几个词', { exact: true }).first()
  const off = page.getByText('自动复习已关', { exact: true }).first()
  await switchButton(page).click()
  await expect(on).toBeVisible()
  await switchButton(page).click()
  await expect(off).toBeVisible()
  await expect(on).toHaveCount(0)
  // The pointer is still on the button.
  await expect(off).toHaveCount(0)
})

test('in a narrow window, the switch is in the menu', async ({ page }) => {
  await prepare(page)
  await page.setViewportSize({ width: 899, height: 720 })
  await page.goto('/')
  const item = page.getByRole('menuitemcheckbox', { name: '自动复习' })
  await expect(page.getByRole('button', { name: '更多' })).toBeVisible()
  await expect(switchButton(page)).toBeHidden()
  await page.getByRole('button', { name: '更多' }).click()
  await expect(item).toBeChecked()
  await item.click()
  await expect(item).not.toBeChecked()
  await page.setViewportSize({ width: 900, height: 720 })
  await expect(item).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(switchButton(page)).toHaveAttribute('aria-pressed', 'false')
})

test('turned on in the middle of a chapter, it begins at its end, and nothing starts over', async ({ page }) => {
  await prepare(page, { config: { isOpen: false, isTipDue: false } })
  await seed(page, { due: ['banner'] })
  await start(page)
  await typeChapter(page, CHAPTER.slice(0, 2))
  await switchButton(page).click()
  await expect(switchButton(page)).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => readWord(page)).toBe('salary')
  await page.waitForTimeout(1200)
  await typeChapter(page, CHAPTER.slice(2))
  await expect(meaning(page, 'banner')).toBeVisible()
})

test('the switches of the chapter do not change the review', async ({ page }) => {
  await prepare(page, { storage: { loopWordConfig: { times: 3 }, isTransVisible: false } })
  await seed(page, { due: ['banner', 'dinner'] })
  await start(page)
  for (const word of CHAPTER) for (let i = 0; i < 3; i++) await typeChapter(page, [word])
  await typeReview(page, ['banner', 'dinner'])
  await expect(result(page).getByText(/复习 2 个，全想起来了/)).toBeVisible()
  expect(await readStorage(page, 'isTransVisible')).toBe(false)
})

test('someone who listens gets the review by its meaning, and the chapter is counted once', async ({ page }) => {
  const events: string[] = []
  await page.route('https://*.mixpanel.com/**', async (route) => {
    const data = new URLSearchParams(route.request().postData() ?? '').get('data')
    if (data) {
      const text = /^[[{]/.test(data) ? data : Buffer.from(data, 'base64').toString()
      events.push(...[JSON.parse(text)].flat().map(({ event }) => event))
    }
    await route.fulfill({ status: 200, json: { status: 1, error: null } })
  })
  await prepare(page, { storage: { isListening: true } })
  await page.goto('/')
  const listen = page.getByRole('button', { name: /^听写/ })
  await expect(listen).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(1200)
  await page.keyboard.press('Enter')
  for (const word of CHAPTER) {
    await expect.poll(() => readWord(page)).toBe('_'.repeat(word.length))
    if (word === 'remote') await typeMistake(page, '9')
    await page.keyboard.type(word, { delay: 20 })
    // The word stays with its meaning for a moment.
    await expect.poll(() => readWord(page)).not.toBe(word)
  }

  await expect(page.getByText('第 1 章的新词打完了，把没记牢的 1 个再打一遍，看中文打出来。')).toBeVisible()
  await expect(meaning(page, 'remote')).toBeVisible()
  await expect(listen).toBeHidden()
  await typeReview(page, ['remote'])
  await expect(result(page).getByText('复习 1 个，全想起来了')).toBeVisible()
  expect(await readStorage(page, 'isListening')).toBe(true)
  expect(await readTable(page, 'chapterRecords')).toHaveLength(1)
  const rows = await readTable<Row & { isListening?: boolean }>(page, 'wordRecords')
  expect(rows.map(({ word, isListening }) => `${word} ${isListening ?? false}`)).toEqual([
    ...CHAPTER.map((word) => `${word} true`),
    'remote false',
  ])
  // They are sent every five seconds.
  await expect.poll(() => events.includes('chapter-review'), { timeout: 10_000 }).toBe(true)
  await page.waitForTimeout(1000)
  expect(events.filter((event) => event === 'Chapter')).toHaveLength(1)
})

test('a word that is marked as known in the review stays away, also after an undo of nothing', async ({ page }) => {
  await prepare(page)
  await seed(page, { due: ['banner', 'dinner'] })
  await start(page)
  await typeChapter(page)
  await expect(page.getByText(/接着复习 2 个词/)).toBeVisible()
  const isFirst = await meaning(page, 'banner').isVisible()
  const [first, second] = isFirst ? ['banner', 'dinner'] : ['dinner', 'banner']
  await page.keyboard.press('Control+k')
  await expect(meaning(page, second)).toBeVisible()
  await page.getByRole('button', { name: '撤销' }).click()
  await expect(meaning(page, first)).toBeVisible()
  await page.keyboard.press('Control+k')
  await typeReview(page, [second])
  // A skipped word was not reviewed.
  await expect(result(page).getByText(/复习 1 个，全想起来了/)).toBeVisible()
})

test('a word that is saved or marked as known in the review keeps the dictionary it came from', async ({ page }) => {
  await prepare(page)
  await seed(page, { due: ['banner', 'dinner'] })
  await start(page)
  await typeChapter(page)
  await expect(page.getByText(/接着复习 2 个词/)).toBeVisible()
  const first = (await meaning(page, 'banner').isVisible()) ? 'banner' : 'dinner'
  await page.getByRole('main').getByRole('button', { name: '加入生词本' }).first().click()
  await expect.poll(async () => (await readData(page)).wordBook).toMatchObject([{ name: first, dict: 'cet4' }])
  await page.keyboard.press('Control+k')
  await expect.poll(async () => (await readData(page)).knownWords).toMatchObject([{ name: first, dict: 'cet4' }])
})

test('starting the review over keeps the results of the chapter', async ({ page }) => {
  await prepare(page)
  await seed(page, { due: ['banner', 'dinner'] })
  await start(page)
  await typeChapter(page, CHAPTER, ['salary'])
  await typeReview(page, ['salary'])
  await page.getByRole('button', { name: '暂停' }).hover()
  await page.getByRole('button', { name: '重新开始' }).click()
  await expect(meaning(page, 'salary')).toBeVisible()
  await typeReview(page, ['salary'])
  for (let i = 0; i < 2; i++) {
    await expect(meaning(page, 'banner').or(meaning(page, 'dinner'))).toBeVisible()
    await typeReview(page, [(await meaning(page, 'banner').isVisible()) ? 'banner' : 'dinner'])
  }
  await expect(result(page).getByText(/复习 3 个，全想起来了/)).toBeVisible()
  await expect(result(page).getByRole('button', { name: '再练这 1 个词' })).toBeVisible()
  expect(await readTable(page, 'chapterRecords')).toHaveLength(1)
})

test('the same chapter in the list of chapters starts it over', async ({ page }) => {
  await prepare(page)
  await seed(page, { due: ['banner'] })
  await start(page)
  await typeChapter(page)
  await expect(meaning(page, 'banner')).toBeVisible()
  await page.locator('header').getByRole('button', { name: '第 1 章' }).click()
  await page.getByRole('option', { name: '第 1 章', exact: true }).click()
  await expect.poll(() => readWord(page)).toBe('cancel')
  await expect(result(page)).toBeHidden()
})

test('a chapter of only known words is left out, and can be practiced anyway', async ({ page }) => {
  const second = FIRST.map((word) => `${word}s`)
  await prepare(page, { words: [...FIRST, ...second, ...CHAPTER] })
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe(FIRST[0])
  await page.goto('/known-words')
  await expect(page.getByText('还没有熟词')).toBeVisible()
  await page.evaluate(
    (names) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('KnownWordsDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('words', 'readwrite')
          names.forEach((name) =>
            transaction.objectStore('words').add({
              name,
              notation: '',
              trans: ['释义'],
              usphone: '',
              ukphone: '',
              language: 'en',
              languageCategory: 'en',
              dict: 'cet6',
              addedAt: Date.now(),
            }),
          )
          transaction.oncomplete = () => {
            open.result.close()
            localStorage.setItem('hasKnownWords', 'true')
            resolve()
          }
        }
      }),
    second,
  )
  await page.goto('/')
  await start(page, FIRST[0])
  await typeChapter(page, FIRST)
  await expect(result(page)).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText('第 2 章都是熟词，已跳过')).toBeVisible()
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.getByRole('button', { name: '照样练' }).click()
  await expect.poll(() => readWord(page)).toBe(second[0])
})

test.describe('who has it', () => {
  test('a new user has it', async ({ page }) => {
    await prepare(page, { config: { isOpen: null, isTipDue: false } })
    await page.goto('/')
    await expect(switchButton(page)).toHaveAttribute('aria-pressed', 'true')
  })

  test('someone who has practiced before hears of it once, and turns it on there', async ({ page }) => {
    await prepare(page, { config: { isOpen: null, isTipDue: false } })
    await seed(page, { due: ['banner'] })
    await expect(switchButton(page)).toHaveAttribute('aria-pressed', 'false')
    await start(page)
    await typeChapter(page)
    await expect(result(page).getByText(/可以试试「自动复习」/)).toBeVisible()
    expect(await readStorage(page, 'autoReview')).toEqual({ isOpen: false, isTipDue: false })
    await result(page).getByRole('button', { name: '打开', exact: true }).click()
    await expect(result(page).getByText(/「自动复习」已打开/)).toBeVisible()
    // These results stay. It begins after the next chapter.
    await expect(result(page)).toBeVisible()
    await page.waitForTimeout(700)
    await page.keyboard.press('Space')
    await typeChapter(page)
    await expect(meaning(page, 'banner')).toBeVisible()
  })

  test('the tip comes only once', async ({ page }) => {
    await prepare(page, { config: { isOpen: null, isTipDue: false } })
    await seed(page, { due: ['banner'] })
    await start(page)
    await typeChapter(page)
    await expect(result(page).getByText(/可以试试「自动复习」/)).toBeVisible()
    await page.waitForTimeout(700)
    await page.keyboard.press('Space')
    await typeChapter(page)
    await expect(result(page)).toBeVisible()
    await expect(result(page).getByText(/可以试试「自动复习」/)).toBeHidden()
  })

  test('a list that the user has chosen and the signs of a program have none', async ({ page }) => {
    await prepare(page, { storage: {} })
    await page.addInitScript(() => localStorage.setItem('currentDict', '"coder"'))
    await page.goto('/')
    await expect.poll(() => readWord(page)).not.toBe('')
    await expect(switchButton(page)).toBeHidden()
  })
})

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)

  test('the review follows the chapter there too', async ({ page }) => {
    await emulatePhone(page)
    await prepare(page, { storage: { hasStartedOnPhone: true } })
    await page.goto('/')
    await page.waitForTimeout(1000)
    for (const word of CHAPTER) {
      if (word === 'remote') await page.keyboard.press('x')
      if (word === 'remote') await page.waitForTimeout(700)
      await typePhoneWord(page, word)
    }
    await expect(page.getByText('新词打完了，把没记牢的 1 个再打一遍，看中文打出来')).toBeVisible()
    await touchKeys(page, 'remote')
    await expect(page.getByTestId('phone-results').getByText('复习 1 个，')).toBeVisible()
  })
})
