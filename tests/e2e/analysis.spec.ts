import { pasteEntry } from './paste-helpers'
import { type Page, expect, readWord, test } from './setup'

type WordRecord = {
  word: string
  daysAgo: number
  hour?: number
  wrongCount?: number
  mistakes?: Record<number, string[]>
  timing?: number[]
  dict?: string
  chapter?: number | null
}
type ChapterRecord = { daysAgo: number; chapter: number | null; time: number; wordCount?: number; rightCount?: number; dict?: string }

/** Opens the statistics with these records, oldest first. */
async function openWithRecords(page: Page, words: WordRecord[], chapters: ChapterRecord[] = []) {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  // This visit creates the database.
  await page.goto('/error-book')
  await expect(page.getByText(/还没有错词|No mistakes yet/)).toBeVisible()
  await page.evaluate(
    ([words, chapters]) =>
      new Promise<void>((resolve) => {
        const getTimeStamp = (daysAgo: number, hour: number) => {
          const time = new Date()
          time.setDate(time.getDate() - daysAgo)
          time.setHours(hour, 0, 0, 0)
          return Math.floor(time.getTime() / 1000)
        }
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction(['wordRecords', 'chapterRecords'], 'readwrite')
          words.forEach(({ word, daysAgo, hour = 20, wrongCount = 0, mistakes = {}, timing, dict = 'cet4', chapter = 0 }) =>
            transaction.objectStore('wordRecords').add({
              word,
              dict,
              chapter,
              wrongCount,
              mistakes,
              timing: timing ?? Array(word.length - 1).fill(200),
              timeStamp: getTimeStamp(daysAgo, hour),
            }),
          )
          chapters.forEach(({ daysAgo, chapter, time, wordCount = 20, rightCount = 20, dict = 'cet4' }) =>
            transaction.objectStore('chapterRecords').add({
              dict,
              chapter,
              time,
              wordCount,
              correctCount: wordCount * 5,
              wrongCount: 0,
              correctWordIndexes: Array.from({ length: rightCount }, (_, i) => i),
              wordNumber: 20,
              wordRecordIds: [],
              timeStamp: getTimeStamp(daysAgo, 20),
            }),
          )
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
    [words, chapters] as const,
  )
  await page.goto('/analysis')
  return errors
}

const group = (page: Page, id: string) => page.locator(`#stats-${id}`)
const tip = (page: Page) => page.getByRole('tooltip')

test('without records the page says how to get some', async ({ page }) => {
  await page.goto('/analysis')
  await expect(page.getByText('还没有练习数据')).toBeVisible()
  await expect(page.getByText('练完一章单词、一组句子或一篇文章后')).toBeVisible()
  await expect(page.getByRole('navigation', { name: '数据统计' })).toBeHidden()
})

test('every word is a dot with its stage, and the stages can be told apart', async ({ page }) => {
  await openWithRecords(page, [
    // Right again after 1, 2, 4 and 7 days.
    ...[14, 13, 11, 7, 0].map((daysAgo) => ({ word: 'cancel', daysAgo })),
    ...[3, 1].map((daysAgo) => ({ word: 'explosive', daysAgo })),
    { word: 'govern', daysAgo: 0, wrongCount: 1, mistakes: { 0: ['h'] } },
  ])
  const words = group(page, 'words')
  await expect(words.getByRole('heading', { name: '练过 3 个单词' })).toBeVisible()
  await expect(words).toContainText('其中 2 个隔天还能打对')
  await expect(words.getByRole('button', { name: /待巩固/ })).toContainText('1')
  await expect(words.getByRole('button', { name: /在记/ })).toContainText('1')
  await expect(words.getByRole('button', { name: /记牢/ })).toContainText('1')

  await page.getByRole('img', { name: /每个点/ }).hover({ position: { x: 8, y: 8 } })
  await expect(tip(page)).toContainText('cancel')
  await expect(tip(page)).toContainText('取消')
  await page.mouse.move(2, 2)
  await expect(tip(page)).toBeHidden()

  await words.getByRole('button', { name: /在记/ }).click()
  await expect(words.getByRole('button', { name: /在记/ })).toHaveAttribute('aria-pressed', 'true')
})

test('with a few words, the charts that need more practice are left out', async ({ page }) => {
  const errors = await openWithRecords(page, [{ word: 'cancel', daysAgo: 0 }], [{ daysAgo: 0, chapter: 0, time: 60 }])
  await expect(page.getByRole('heading', { name: '练过 1 个单词' })).toBeVisible()
  await expect(page.getByText('看着打和默写都算')).toBeHidden()
  await expect(page.getByText('再练几周，这里会画出你的变化')).toBeVisible()
  await expect(group(page, 'keyboard')).toBeHidden()
  await expect(page.getByRole('button', { name: '手指' })).toBeHidden()
  expect(errors).toEqual([])
})

test('old and broken records do not stop the page', async ({ page }) => {
  const errors = await openWithRecords(
    page,
    [
      { word: 'a', daysAgo: 800, timing: [] },
      { word: 'cancel', daysAgo: 400, timing: [100], wrongCount: 2 },
      { word: 'cancel', daysAgo: 30, timing: [9_000_000, 100, 100, 100, 100], chapter: null },
      { word: 'removed', daysAgo: 20, dict: 'no-such-dictionary', chapter: 3 },
      // The clock was wrong for a while.
      { word: 'govern', daysAgo: -2 },
      { word: 'remote', daysAgo: 1 },
    ],
    [
      { daysAgo: 800, chapter: 0, time: 0, wordCount: 0, rightCount: 0 },
      { daysAgo: 30, chapter: 9999, time: 60 },
      { daysAgo: 20, chapter: 3, time: 500_000, dict: 'no-such-dictionary' },
    ],
  )
  await expect(page.getByRole('heading', { name: '练过 5 个单词' })).toBeVisible()
  await expect(page.getByText('NaN')).toHaveCount(0)
  expect(errors).toEqual([])
  // The first years can still be seen.
  const range = group(page, 'practice').getByRole('group', { name: '时间范围' })
  await range.getByRole('button').last().click()
  await expect(range.getByRole('button').last()).toHaveAttribute('aria-pressed', 'true')
  await expect(group(page, 'practice').getByRole('status')).toContainText('1 个单词')
})

test('a word that is forgotten again and a long break are described as they are', async ({ page }) => {
  await openWithRecords(page, [
    { word: 'cancel', daysAgo: 63, hour: 1 },
    { word: 'cancel', daysAgo: 62, hour: 6 },
    { word: 'cancel', daysAgo: 61, hour: 11, wrongCount: 1, mistakes: { 0: ['v'] } },
    { word: 'govern', daysAgo: 60, hour: 16 },
  ])
  const words = group(page, 'words')
  await words.getByRole('button', { name: /待巩固/ }).hover()
  await expect(tip(page)).toContainText('或者后来又打错了')
  await expect(words.getByRole('button', { name: /待巩固/ })).toContainText('2')
  // Four days are no habit.
  await expect(page.getByRole('heading', { name: /练得最多|多半在/ })).toBeHidden()
  // Nobody needs to read that they did not practice.
  await expect(group(page, 'practice').getByText(/最近 7 天/)).toBeHidden()
})

test('the usual hours are only called so when most letters are from them', async ({ page }) => {
  // Three of eight days are from 9 to 12 o'clock.
  await openWithRecords(
    page,
    [9, 10, 11, 1, 5, 14, 18, 22].map((hour, i) => ({ word: 'cancel', daysAgo: 10 - i, hour })),
  )
  await expect(page.getByRole('heading', { name: '9:00 到 12:00 练得最多' })).toBeVisible()
  await expect(page.getByText('38% 的字母是这段时间打的')).toBeVisible()
})

test('the new words of four weeks are the ones of the last 28 days', async ({ page }) => {
  const words = ['cancel', 'explosive', 'numerous', 'govern', 'analyse', 'discourage', 'resemble', 'remote', 'salary', 'pollution']
  await openWithRecords(
    page,
    words.map((word, i) => ({ word, daysAgo: [60, 40, 34, 30, 29, 28, 27, 14, 7, 0][i] })),
  )
  await expect(page.getByRole('heading', { name: '最近四周多了 4 个单词' })).toBeVisible()
})

test('a few letters or one quick word do not decide what is worst or best', async ({ page }) => {
  const weeks = [35, 28, 21, 14, 7]
  await openWithRecords(
    page,
    [
      ...Array.from(
        { length: 40 },
        (_, i): WordRecord => ({
          word: 'cancel',
          daysAgo: 35 - (i % 5) * 7,
          ...(i < 4 ? { wrongCount: 1, mistakes: { 0: ['v'] } } : {}),
        }),
      ),
      ...Array.from({ length: 40 }, (): WordRecord => ({ word: 'sadfghjkrtyuio', daysAgo: 7 })),
      { word: 'pop', daysAgo: 7, wrongCount: 1, mistakes: { 0: ['o'] } },
    ],
    [
      ...weeks.map((daysAgo) => ({ daysAgo, chapter: 0, time: 60 })),
      // 60 words per minute, but only one word.
      { daysAgo: 0, chapter: 1, time: 1, wordCount: 1 },
    ],
  )
  await expect(page.getByText('最快的一周是 20 WPM')).toBeVisible()
  const keyboard = group(page, 'keyboard')
  await expect(keyboard).toContainText('按标准指法算，左手中指最容易打错')
  // Scrolling to the finger hides the tip again.
  await expect(async () => {
    await page.mouse.move(0, 0)
    await keyboard.getByText('小指').last().hover()
    await expect(tip(page)).toContainText('打得还不多', { timeout: 500 })
  }).toPass()
})

test('the text in the charts keeps its size in a narrow window', async ({ page }) => {
  await page.setViewportSize({ width: 620, height: 800 })
  await openWithRecords(page, [
    { word: 'cancel', daysAgo: 300 },
    { word: 'cancel', daysAgo: 1 },
  ])
  const heights = await group(page, 'practice')
    .locator('svg text')
    .evaluateAll((texts) => texts.map((text) => text.getBoundingClientRect().height))
  expect(Math.min(...heights)).toBeGreaterThan(12)
})

test('records without some fields are repaired or left out', async ({ page }) => {
  const errors = await openWithRecords(page, [{ word: 'cancel', daysAgo: 1 }])
  await expect(page.getByRole('heading', { name: '练过 1 个单词' })).toBeVisible()
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction(['wordRecords', 'chapterRecords'], 'readwrite')
          const timeStamp = Math.floor(Date.now() / 1000)
          transaction.objectStore('wordRecords').add({ word: 'govern', dict: 'cet4', chapter: 0, timeStamp })
          transaction.objectStore('wordRecords').add({ word: 'remote', dict: 'cet4', chapter: 0, timing: [], mistakes: {}, wrongCount: 0 })
          transaction.objectStore('wordRecords').add({ dict: 'cet4', chapter: 0, timeStamp, timing: [], mistakes: {}, wrongCount: 0 })
          transaction.objectStore('chapterRecords').add({ dict: 'cet4', chapter: 0, timeStamp, time: 60, wordCount: 20, wordNumber: 20 })
          transaction.objectStore('chapterRecords').add({ dict: 'cet4', chapter: 0, time: 60, wordCount: 20 })
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
  )
  await page.reload()
  await expect(page.getByRole('heading', { name: '练过 2 个单词' })).toBeVisible()
  await expect(page.getByText('NaN')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('the calendar opens a day, first the last one with practice', async ({ page }) => {
  await openWithRecords(
    page,
    [
      { word: 'cancel', daysAgo: 5, wrongCount: 1, mistakes: { 0: ['x'] } },
      { word: 'explosive', daysAgo: 5 },
      { word: 'govern', daysAgo: 2 },
    ],
    [{ daysAgo: 5, chapter: 0, time: 120 }],
  )
  const practice = group(page, 'practice')
  await expect(practice.getByRole('heading', { name: '一共练了 2 天' })).toBeVisible()
  const detail = practice.getByRole('status')
  await expect(detail).toContainText('1 个单词')
  const day = await page.evaluate(() => {
    const now = new Date()
    return Math.floor(now.getTime() / 86_400_000 - now.getTimezoneOffset() / 1440)
  })
  await practice.locator(`[data-day="${day - 5}"]`).click()
  await expect(detail).toContainText('2 个单词，练完的部分用了 2 分钟')
  await expect(detail).toContainText('CET-4 第 1 章')
  await expect(detail.getByRole('listitem')).toHaveText(['cancel'])
  await practice.locator(`[data-day="${day}"]`).click()
  await expect(detail).toContainText('没有练习')
  // The arrow keys go to the day before.
  await practice.getByRole('application').focus()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(detail).toContainText('1 个单词')
  // Enter does nothing in the calendar.
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  await expect(detail).toBeVisible()
})

test('the speed is the one of the results screen, and only a gain is a headline', async ({ page }) => {
  const weeks = [49, 42, 35, 28, 21, 14, 7, 0]
  const words = weeks.map((daysAgo) => ({ word: 'cancel', daysAgo }))
  // From 20 to 40 words per minute.
  await openWithRecords(
    page,
    words,
    weeks.map((daysAgo, i) => ({ daysAgo, chapter: 0, time: i < 4 ? 60 : 30 })),
  )
  await expect(page.getByRole('heading', { name: '比刚开始快了 20 WPM' })).toBeVisible()
  await expect(group(page, 'speed')).toContainText('头 4 周平均 20，最近练的 4 周平均 40')
})

test('the keyboard marks the key that should have been pressed, by how often it is missed', async ({ page }) => {
  // E is missed more often in total, but C more often each time.
  const words = Array.from({ length: 40 }, (_, i): WordRecord[] => [
    { word: 'cancel', daysAgo: 1, ...(i < 12 ? { wrongCount: 1, mistakes: { 0: ['v'] } } : {}) },
    { word: 'representative', daysAgo: 1, ...(i < 14 ? { wrongCount: 1, mistakes: { 1: ['w'] } } : {}) },
  ]).flat()
  await openWithRecords(page, words)
  const keyboard = group(page, 'keyboard')
  await expect(keyboard.getByRole('heading', { name: 'C 最容易打错' })).toBeVisible()
  await expect(keyboard.getByRole('listitem').filter({ hasText: 'C → V' })).toContainText('12 次')
  // Scrolling to the key hides the tip again.
  await expect(async () => {
    await page.mouse.move(0, 0)
    await keyboard.getByText('C', { exact: true }).hover()
    await expect(tip(page)).toContainText('打错 13.0%', { timeout: 500 })
  }).toPass()
  await keyboard.getByRole('button', { name: '打得慢' }).click()
  await expect(keyboard.getByRole('heading', { name: /找得最慢/ })).toBeVisible()
})

test('the words with mistakes can be practiced from here', async ({ page }) => {
  await openWithRecords(page, [
    { word: 'govern', daysAgo: 1, wrongCount: 1, mistakes: { 0: ['h'] } },
    { word: 'explosive', daysAgo: 1, wrongCount: 3, mistakes: { 0: ['r', 'w', 'r'] } },
    { word: 'remote', daysAgo: 1 },
  ])
  const button = page.getByRole('button', { name: '练这 2 个词' })
  await button.focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => readWord(page)).toBe('explosive')
})

test('a chapter opens from its square', async ({ page }) => {
  await openWithRecords(page, [{ word: 'cancel', daysAgo: 1 }], [{ daysAgo: 1, chapter: 0, time: 60, rightCount: 15 }])
  const chapters = page.getByRole('listitem', { name: 'CET-4' })
  await expect(chapters).toContainText('1 / 131 章')
  await chapters.getByRole('button', { name: '第 1 章', exact: true }).hover()
  await expect(tip(page)).toContainText('75% 的词一次打对')
  await chapters.getByRole('button', { name: '第 3 章', exact: true }).click()
  await expect(page.getByRole('button', { name: /第 3 章/ })).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
})

test('the review starts from here, and Escape goes back to the practice', async ({ page }) => {
  await openWithRecords(page, [
    { word: 'cancel', daysAgo: 2 },
    { word: 'govern', daysAgo: 0 },
  ])
  await expect(page.getByRole('button', { name: '今日复习 1 词' })).toBeVisible()
  await page.getByRole('navigation', { name: '数据统计' }).getByRole('button', { name: '坚持' }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/$/)
  await page.getByRole('link', { name: '查看数据统计' }).click()
  await page.getByRole('button', { name: '今日复习 1 词' }).click()
  await expect(page.getByText('看释义默写')).toBeVisible()
})

type Keys = { word: string; timing: number[]; mistakes?: Record<number, string[]>; isHidden?: true }
type Typed = {
  daysAgo: number
  hour?: number
  mode?: 'copy' | 'cloze' | 'translation' | 'dictation'
  /** In milliseconds. */
  time?: number
  correctCount?: number
  wrongCount?: number
  mistakes?: { word: string; count: number; isPeeked?: boolean }[]
  keys?: Keys[]
}
type SentenceRecord = Typed & { word: string; dict?: string; isSkipped?: boolean }
type ArticleRecord = Typed & { article: string; round: string; line: number }
type ArticleProgress = { id: string; round: string; line: number; lineCount: number; typedCount: number; finishCount: number }
type Texts = {
  sentences?: SentenceRecord[]
  lines?: ArticleRecord[]
  progress?: ArticleProgress[]
  /** Rows as they are, to see what the page does with broken ones. */
  rawSentences?: unknown[]
  rawLines?: unknown[]
}

/** Adds typed sentences, of the dictionaries and of articles, and opens the statistics. Each is 60 keys in 12 seconds. */
async function openWithTexts(page: Page, texts: Texts, words: WordRecord[] = []) {
  const errors = await openWithRecords(page, words)
  // The page has read its databases, so they are there.
  await expect(
    page
      .locator('[id^="stats-"]')
      .or(page.getByText(/还没有练习数据|No practice data yet/))
      .first(),
  ).toBeVisible()
  await page.evaluate(async ({ sentences = [], lines = [], progress = [], rawSentences = [], rawLines = [] }) => {
    const getTimeStamp = (daysAgo: number, hour: number, order: number) => {
      const time = new Date()
      time.setDate(time.getDate() - daysAgo)
      time.setHours(hour, 0, order, 0)
      return Math.floor(time.getTime() / 1000)
    }
    const toRecord = ({ daysAgo, hour = 20, mode = 'copy', time = 12_000, ...more }: Typed, order: number) => {
      const timeStamp = getTimeStamp(daysAgo, hour, order)
      const id = `${String(timeStamp).padStart(12, '0')}-${String(order).padStart(5, '0')}`
      return { id, mode, time, timeStamp, correctCount: 60, wrongCount: 0, mistakes: [], ...more }
    }
    const add = (name: string, rows: Record<string, unknown[]>) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open(name)
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const transaction = open.result.transaction(Object.keys(rows), 'readwrite')
          Object.entries(rows).forEach(([table, list]) => list.forEach((row) => transaction.objectStore(table).put(row)))
          transaction.onerror = () => reject(transaction.error)
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      })
    await add('SentenceDB', {
      records: [...sentences.map((record, i) => ({ dict: 'cet4', ...toRecord(record, i) })), ...rawSentences],
    })
    await add('ArticleDB', {
      records: [...lines.map(toRecord), ...rawLines],
      progress: progress.map((row, i) => ({
        index: row.line,
        part: 0,
        partCount: 1,
        scores: {},
        missed: [],
        usedAt: Date.now() - (progress.length - i) * 1000,
        ...row,
      })),
    })
  }, texts)
  await page.reload()
  return errors
}

const today = (page: Page) =>
  page.evaluate(() => {
    const now = new Date()
    return Math.floor(now.getTime() / 86_400_000 - now.getTimezoneOffset() / 1440)
  })
const menu = (page: Page) => page.getByRole('navigation', { name: '数据统计' })
/** A whole article, typed in one round, each sentence in the given seconds. */
const round = (article: string, name: string, daysAgo: number, lineCount: number, seconds = 12, more: Partial<Typed> = {}) =>
  Array.from({ length: lineCount }, (_, line): ArticleRecord => ({ article, round: name, line, daysAgo, time: seconds * 1000, ...more }))

test.describe('sentences', () => {
  test('someone who only types sentences sees them, and nothing about words', async ({ page }) => {
    const errors = await openWithTexts(page, {
      sentences: [
        { word: 'cancel', daysAgo: 3 },
        { word: 'cancel', daysAgo: 3, mode: 'cloze' },
        { word: 'explosive', daysAgo: 3 },
        // Right on the next day, from the translation.
        { word: 'cancel', daysAgo: 2, mode: 'translation' },
        { word: 'explosive', daysAgo: 2, mode: 'translation', wrongCount: 2, mistakes: [{ word: 'device', count: 2 }] },
        { word: 'numerous', daysAgo: 0, mistakes: [{ word: 'species', count: 0, isPeeked: true }] },
      ],
    })
    const sentences = group(page, 'sentences')
    await expect(sentences.getByRole('heading', { name: '练过 3 句' })).toBeVisible()
    await expect(sentences).toContainText('其中 1 句隔天复习时不看英文也打对了')
    await expect(sentences.getByRole('button', { name: /待巩固/ })).toContainText('2')
    await expect(sentences.getByRole('button', { name: /在记/ })).toContainText('1')
    await expect(sentences.getByRole('button', { name: /记牢/ })).toContainText('0')
    // Six times 12 seconds, and 60 keys in 12 seconds are 60 words per minute.
    await expect(sentences).toContainText('6句次')
    await expect(sentences).toContainText('1分钟')
    await expect(sentences).toContainText('60WPM')
    await expect(sentences.getByRole('listitem').filter({ hasText: 'device' })).toContainText('×2')
    await expect(sentences.getByRole('listitem').filter({ hasText: 'species' })).toBeVisible()
    // Too few sentences to say how each way to type goes.
    await expect(sentences.getByText('一次打对')).toBeHidden()

    await expect(group(page, 'words')).toHaveCount(0)
    await expect(group(page, 'keyboard')).toHaveCount(0)
    await expect(page.getByText('还没有练习数据')).toBeHidden()
    await expect(group(page, 'practice').getByRole('heading', { name: '一共练了 3 天' })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('a dot shows its sentence, and the stages can be chosen', async ({ page }) => {
    await openWithTexts(page, {
      sentences: [
        { word: 'cancel', daysAgo: 3 },
        { word: 'cancel', daysAgo: 3, mode: 'cloze' },
        { word: 'cancel', daysAgo: 2, mode: 'translation' },
        { word: 'explosive', daysAgo: 3 },
        // Without the round with gaps before, this is the first one that the reviews count.
        { word: 'explosive', daysAgo: 2, mode: 'translation' },
      ],
    })
    const sentences = group(page, 'sentences')
    await expect(sentences.getByRole('button', { name: /待巩固/ })).toContainText('1')
    await expect(sentences.getByRole('button', { name: /在记/ })).toContainText('1')
    await expect(async () => {
      await page.mouse.move(0, 0)
      await sentences.getByRole('img', { name: /句子图/ }).hover({ position: { x: 8, y: 8 } })
      await expect(tip(page)).toContainText("I had to cancel the order because we didn't have enough money.", { timeout: 500 })
    }).toPass()
    await expect(tip(page)).toContainText('隔天复习时不看英文打对过，还没到记牢')
    await sentences.getByRole('button', { name: /在记/ }).click()
    await expect(sentences.getByRole('button', { name: /在记/ })).toHaveAttribute('aria-pressed', 'true')
  })

  test('each way to type says how many sentences were right at once, from ten sentences on', async ({ page }) => {
    const words = ['cancel', 'explosive', 'numerous', 'govern', 'analyse', 'discourage', 'resemble', 'remote', 'salary', 'pollution']
    await openWithTexts(page, {
      sentences: [
        ...words.map((word): SentenceRecord => ({ word, daysAgo: 5 })),
        ...words.slice(0, 9).map((word): SentenceRecord => ({ word, daysAgo: 5, mode: 'cloze' })),
        // Four of ten have a mistake, or a look at the word.
        ...words.map(
          (word, i): SentenceRecord => ({
            word,
            daysAgo: 4,
            mode: 'translation',
            mistakes: i < 3 ? [{ word, count: 1 }] : i === 3 ? [{ word, count: 0, isPeeked: true }] : [],
          }),
        ),
      ],
    })
    const sentences = group(page, 'sentences')
    await expect(sentences.getByRole('heading', { name: '只看中文时，60% 的句子一次打对' })).toBeVisible()
    await expect(sentences.getByRole('listitem').filter({ hasText: '看着打' })).toContainText('100%，共 10 句次')
    await expect(sentences.getByRole('listitem').filter({ hasText: '只看中文' })).toContainText('60%，共 10 句次')
    // Nine are not enough.
    await expect(sentences.getByRole('listitem').filter({ hasText: '挖空' })).toHaveCount(0)
    // Six were right. One of them had no round with gaps before, so the reviews begin with this one.
    await expect(sentences).toContainText('其中 5 句隔天复习时不看英文也打对了')
  })

  test('the review of today starts from here', async ({ page }) => {
    await openWithTexts(page, {
      sentences: [
        { word: 'cancel', daysAgo: 2 },
        { word: 'cancel', daysAgo: 2, mode: 'cloze' },
        { word: 'explosive', daysAgo: 2 },
        { word: 'explosive', daysAgo: 2, mode: 'cloze' },
        // Not due: typed today for the first time.
        { word: 'numerous', daysAgo: 0 },
        { word: 'numerous', daysAgo: 0, mode: 'cloze' },
        // Only copied so far, which the reviews do not count.
        { word: 'govern', daysAgo: 2 },
      ],
    })
    await group(page, 'sentences').getByRole('button', { name: '今日复习 2 句' }).click()
    await expect(page).toHaveURL(/\/sentences$/)
    await expect(page.locator('[data-testid="sentence"][aria-current]')).toHaveAttribute('data-mode', 'translation')
  })

  test('a sentence that was left out is not a practice', async ({ page }) => {
    await openWithTexts(page, {
      sentences: [
        { word: 'cancel', daysAgo: 1 },
        { word: 'explosive', daysAgo: 0, isSkipped: true, time: 0, correctCount: 0 },
      ],
    })
    await expect(group(page, 'sentences').getByRole('heading', { name: '练过 1 句' })).toBeVisible()
    await expect(group(page, 'practice').getByRole('heading', { name: '一共练了 1 天' })).toBeVisible()
  })
})

test.describe('articles', () => {
  test('each article is a row: how far, how often, how fast, and whether a round was faster than the first', async ({ page }) => {
    const errors = await openWithTexts(page, {
      lines: [
        // 60 keys in 18 seconds are 40 words per minute, in 14.4 seconds 50.
        ...round('fox', 'a', 9, 8, 18),
        ...round('fox', 'b', 6, 8, 14.4, { wrongCount: 3 }),
        ...round('fox', 'c', 1, 2, 12),
        ...round('wolf', 'd', 3, 3, 12, { mistakes: [{ word: 'shepherd', count: 1 }] }),
        ...round('gone', 'e', 12, 2, 12),
      ],
      progress: [
        { id: 'fox', round: 'c', line: 2, lineCount: 8, typedCount: 2, finishCount: 2 },
        { id: 'wolf', round: 'd', line: 3, lineCount: 10, typedCount: 3, finishCount: 0 },
      ],
    })
    const articles = group(page, 'articles')
    await expect(articles.getByRole('heading', { name: '打完 1 篇文章' })).toBeVisible()
    await expect(articles).toContainText('有 1 篇看着打完了不止一遍，其中 1 篇比第一遍快了')
    await expect(articles).toContainText('23句')
    const rows = articles.getByRole('list').first().getByRole('listitem')
    await expect(rows).toHaveCount(3)
    // The last one first.
    await expect(rows.nth(0)).toContainText('狐狸和葡萄')
    await expect(rows.nth(0)).toContainText('The Fox and the Grapes')
    await expect(rows.nth(0)).toContainText('打完 2 遍，这一遍打到 25%')
    // The last whole round, and not the two sentences since.
    await expect(rows.nth(0)).toContainText('50 WPM')
    await expect(rows.nth(0)).toContainText('比第一遍 +10')
    await expect(rows.nth(0)).toContainText('95%')
    await expect(rows.nth(1)).toContainText('狼来了')
    await expect(rows.nth(1)).toContainText('这一遍打到')
    await expect(rows.nth(1)).toContainText('60 WPM')
    await expect(rows.nth(1)).not.toContainText('比第一遍')
    // A pasted article that the user has deleted since.
    await expect(rows.nth(2)).toContainText('已删除的文章')
    await expect(rows.nth(2).getByRole('button')).toBeDisabled()
    await expect(articles.locator('li[data-tip]').filter({ hasText: 'shepherd' })).toContainText('×3')

    await rows.nth(0).getByRole('button').click()
    await expect(page).toHaveURL(/\/articles\?id=fox$/)
    await expect(page.locator('[data-testid="sentence"][aria-current]')).toContainText('"Just the thing to quench my thirst," quoth he.')
    // An article is a practice of its own: Escape leads to its list, and the side bar back to the statistics.
    await page.keyboard.press('Escape')
    await expect(pasteEntry(page)).toBeVisible()
    await page.getByRole('link', { name: '查看数据统计' }).click()
    await expect(group(page, 'articles')).toBeVisible()
    expect(errors).toEqual([])
  })

  test('a second round that is not faster is not called so, and other ways to type are not compared', async ({ page }) => {
    await openWithTexts(page, {
      lines: [
        ...round('fox', 'a', 9, 8, 14.4),
        // One word per minute more is chance.
        ...round('fox', 'b', 6, 8, 14.1),
        // Much slower, but from memory.
        ...round('fox', 'c', 2, 8, 40, { mode: 'cloze' }),
      ],
      progress: [{ id: 'fox', round: 'c', line: 0, lineCount: 8, typedCount: 8, finishCount: 3 }],
    })
    const articles = group(page, 'articles')
    await expect(articles.getByRole('heading', { name: '打完 1 篇文章' })).toBeVisible()
    await expect(articles).toContainText('每一行是一篇，最近打的在前面')
    await expect(articles).toContainText('打完 3 遍')
    await expect(articles).toContainText('51 WPM')
    await expect(articles).not.toContainText('比第一遍')
  })

  test('an article that is not typed to the end yet is only started', async ({ page }) => {
    await openWithTexts(page, {
      lines: round('fox', 'a', 0, 3),
      progress: [{ id: 'fox', round: 'a', line: 3, lineCount: 8, typedCount: 3, finishCount: 0 }],
    })
    const articles = group(page, 'articles')
    await expect(articles.getByRole('heading', { name: '打过 1 篇文章' })).toBeVisible()
    await expect(articles).toContainText('这一遍打到 38%')
    await expect(group(page, 'sentences')).toHaveCount(0)
    await expect(group(page, 'words')).toHaveCount(0)
  })

  test('more than five articles open on request', async ({ page }) => {
    const ids = ['fox', 'wolf', 'wind', 'lion', 'bed', 'hare', 'shadow']
    await openWithTexts(page, { lines: ids.flatMap((id, i) => round(id, `r${i}`, i, 2)) })
    const articles = group(page, 'articles')
    const rows = articles.getByRole('list').first().getByRole('listitem')
    await expect(rows).toHaveCount(5)
    await articles.getByRole('button', { name: '显示全部 7 篇' }).click()
    await expect(rows).toHaveCount(7)
    await expect(rows.nth(6)).toContainText('狗和影子')
  })
})

test.describe('words, sentences and articles together', () => {
  test('a day counts all three, and the calendar goes by the letters', async ({ page }) => {
    await openWithTexts(
      page,
      {
        sentences: [
          { word: 'cancel', daysAgo: 0, mistakes: [{ word: 'order', count: 1 }] },
          { word: 'explosive', daysAgo: 0 },
          { word: 'cancel', daysAgo: 0, mode: 'cloze' },
          // 720 letters on one day.
          ...Array.from({ length: 12 }, (): SentenceRecord => ({ word: 'govern', daysAgo: 4 })),
        ],
        lines: round('fox', 'a', 0, 3),
      },
      [
        { word: 'remote', daysAgo: 0 },
        { word: 'salary', daysAgo: 2 },
      ],
    )
    const practice = group(page, 'practice')
    await expect(practice.getByRole('heading', { name: '一共练了 3 天' })).toBeVisible()
    const detail = practice.getByRole('status')
    // Six sentences of 12 seconds each.
    await expect(detail).toContainText('1 个单词，2 句，文章 3 句，练完的部分用了 1 分钟')
    await expect(detail).toContainText('狐狸和葡萄')
    await expect(detail.getByRole('listitem')).toHaveText(['order'])
    const day = await today(page)
    // 6 letters of a word and 6 times 60 of the sentences, one word of 6 letters, and 720 letters.
    await expect(practice.locator(`[data-day="${day}"]`)).toHaveAttribute('fill', 'var(--level-3)')
    await expect(practice.locator(`[data-day="${day - 2}"]`)).toHaveAttribute('fill', 'var(--level-1)')
    await expect(practice.locator(`[data-day="${day - 4}"]`)).toHaveAttribute('fill', 'var(--level-4)')
    await practice.locator(`[data-day="${day - 4}"]`).click()
    await expect(detail).toContainText('1 句，用了 2 分钟')

    await expect(menu(page).getByRole('button')).toHaveText(['单词', '句子', '文章', '坚持', '速度'])
    await menu(page).getByRole('button', { name: '文章' }).click()
    await expect(group(page, 'articles').getByRole('heading', { name: '打过 1 篇文章' })).toBeInViewport()
  })

  test('the keys and fingers count the words of sentences and articles that were in view', async ({ page }) => {
    const timing = (word: string) => Array(word.length - 1).fill(200)
    const keys = (word: string, more: Partial<Keys> = {}): Keys => ({ word, timing: timing(word), ...more })
    // As in the test with words: E is missed more often in total, but C more often each time.
    const typed = Array.from({ length: 40 }, (_, i): Keys[] => [
      // With the punctuation around a word, which the user can type too.
      i < 12 ? keys('"cancel,', { mistakes: { 1: ['v'], 7: ['m'] } }) : keys(i % 2 ? 'Cancel' : 'cancel'),
      keys('representative', i < 14 ? { mistakes: { 1: ['w'] } } : {}),
      // A word from memory says nothing about the fingers.
      keys('cancel', { mistakes: { 0: ['x', 'x'], 3: ['x'] }, isHidden: true }),
    ])
    await openWithTexts(page, {
      sentences: typed.slice(0, 20).map((keys): SentenceRecord => ({ word: 'cancel', daysAgo: 1, mode: 'cloze', keys })),
      lines: typed.slice(20).map((keys, line): ArticleRecord => ({ article: 'fox', round: 'a', line, daysAgo: 1, keys })),
    })
    const keyboard = group(page, 'keyboard')
    await expect(keyboard.getByRole('heading', { name: 'C 最容易打错' })).toBeVisible()
    await expect(keyboard.getByRole('listitem').filter({ hasText: 'C → V' })).toContainText('12 次')
    await expect(keyboard.getByRole('listitem').filter({ hasText: 'C → X' })).toHaveCount(0)
    await expect(async () => {
      await page.mouse.move(0, 0)
      await keyboard.getByText('C', { exact: true }).hover()
      await expect(tip(page)).toContainText('打错 13.0%', { timeout: 500 })
    }).toPass()
    await expect(keyboard).toContainText('句子和文章里看着打的词也算在内。')
    await expect(group(page, 'words')).toHaveCount(0)
  })

  test('sentences from before the keys were recorded leave the keys to the words, and say so', async ({ page }) => {
    const words = Array.from({ length: 40 }, (_, i): WordRecord[] => [
      { word: 'cancel', daysAgo: 1, ...(i < 12 ? { wrongCount: 1, mistakes: { 0: ['v'] } } : {}) },
      { word: 'representative', daysAgo: 1 },
    ]).flat()
    await openWithTexts(page, { sentences: [{ word: 'cancel', daysAgo: 1 }] }, words)
    const keyboard = group(page, 'keyboard')
    await expect(keyboard.getByRole('heading', { name: 'C 最容易打错' })).toBeVisible()
    await expect(keyboard).toContainText('这一组现在只有单词练习的数据，句子和文章从下一次练习起也会算进来。')
    await expect(async () => {
      await page.mouse.move(0, 0)
      await keyboard.getByText('C', { exact: true }).hover()
      await expect(tip(page)).toContainText('打错 13.0%', { timeout: 500 })
    }).toPass()
  })

  test('once some sentences have their keys, the page says that the earlier ones have none', async ({ page }) => {
    const words = Array.from({ length: 40 }, (_, i): WordRecord[] => [
      { word: 'cancel', daysAgo: 1, ...(i < 12 ? { wrongCount: 1, mistakes: { 0: ['v'] } } : {}) },
      { word: 'representative', daysAgo: 1 },
    ]).flat()
    const sentences: SentenceRecord[] = [
      { word: 'cancel', daysAgo: 1 },
      { word: 'explosive', daysAgo: 0, keys: [{ word: 'The', timing: [100, 100] }] },
    ]
    await openWithTexts(page, { sentences }, words)
    const keyboard = group(page, 'keyboard')
    await expect(keyboard).toContainText('句子和文章里看着打的词也算在内，更早打的那些没有这项记录。')
    // The words alone decide here, as before.
    await expect(async () => {
      await page.mouse.move(0, 0)
      await keyboard.getByText('C', { exact: true }).hover()
      await expect(tip(page)).toContainText('打错 13.0%', { timeout: 500 })
    }).toPass()
  })

  test('the speed of sentences and articles has charts of its own, from four weeks on', async ({ page }) => {
    // Ten sentences a week are 600 keys. From 40 to 60 words per minute.
    const week = (daysAgo: number, seconds: number, more: Partial<Typed> = {}) =>
      Array.from({ length: 5 }, (): SentenceRecord => ({ word: 'cancel', daysAgo, time: seconds * 1000, ...more }))
    const weeks = [28, 21, 14, 7]
    await openWithTexts(page, {
      sentences: [
        ...weeks.slice(1).flatMap((daysAgo, i) => week(daysAgo, 18 - i * 3)),
        // Slow, but from memory: not a speed of typing.
        ...weeks.flatMap((daysAgo) => week(daysAgo, 60, { mode: 'translation' })),
      ],
      lines: weeks.slice(1).flatMap((daysAgo, i) => round('fox', `r${i}`, daysAgo, 5, 18 - i * 3)),
    })
    const speed = group(page, 'speed')
    await expect(speed).toContainText('再练几周，这里会画出你的变化')
    await expect(speed.getByRole('heading', { name: '句子和文章：每周的速度' })).toBeHidden()

    await openWithTexts(page, { sentences: week(28, 18), lines: round('fox', 'r', 28, 5, 18) })
    await expect(speed.getByRole('heading', { name: '句子和文章：每周的速度' })).toBeVisible()
    await expect(speed.getByRole('heading', { name: '句子和文章：每周的正确率' })).toBeVisible()
    await expect(speed).toContainText('和单词的速度算法不同，不能直接比')
  })

  test('broken and odd records of sentences and articles do not stop the page', async ({ page }) => {
    const errors = await openWithTexts(page, {
      sentences: [
        { word: 'cancel', daysAgo: 1 },
        // A clock that was wrong.
        { word: 'explosive', daysAgo: -400 },
        { word: 'no-such-word', daysAgo: 1, dict: 'gone', time: 0, correctCount: 0 },
      ],
      lines: round('fox', 'a', 1, 2),
      rawSentences: [
        {
          id: 'x1',
          word: 'govern',
          dict: 'cet4',
          mode: 'copy',
          timeStamp: 'yesterday',
          time: 1,
          correctCount: 1,
          wrongCount: 0,
          mistakes: [],
        },
        { id: 'x2', word: 'govern', dict: 'cet4', mode: 'copy', timeStamp: 1_700_000_000, time: 9000, correctCount: 50, wrongCount: 0 },
        { id: 'x3' },
        {
          id: 'x4',
          word: 'remote',
          dict: 'cet4',
          mode: 'copy',
          timeStamp: 1_700_000_100,
          time: 9000,
          correctCount: 50,
          wrongCount: 0,
          mistakes: [],
          keys: [{ word: 'remote' }, { timing: [1] }, null, { word: 'abc', timing: 'fast' }, { word: 'ab', timing: [100], mistakes: 5 }],
        },
      ],
      rawLines: [
        { id: 'y1', article: 'fox' },
        {
          id: 'y2',
          article: 'fox',
          round: 'a',
          line: 99,
          mode: 'copy',
          timeStamp: 1_700_000_000,
          time: -5,
          correctCount: 'many',
          wrongCount: 0,
        },
        {
          id: 'y3',
          article: 'fox',
          round: 'a',
          line: 3,
          mode: 'copy',
          timeStamp: 1_700_000_000,
          time: 9000,
          correctCount: 50,
          wrongCount: 0,
          keys: 7,
        },
      ],
    })
    await expect(group(page, 'sentences').getByRole('heading', { name: /练过 \d 句/ })).toBeVisible()
    await expect(group(page, 'articles').getByRole('heading', { name: '打过 1 篇文章' })).toBeVisible()
    await expect(group(page, 'practice').getByRole('heading', { name: /一共练了 \d 天/ })).toBeVisible()
    await expect(page.getByText('NaN')).toHaveCount(0)
    await expect(page.getByText('Infinity')).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test.describe('in English', () => {
    test.use({ locale: 'en-US' })

    test('the page has its words', async ({ page }) => {
      await openWithTexts(page, {
        sentences: [
          { word: 'cancel', daysAgo: 2 },
          { word: 'cancel', daysAgo: 1, mode: 'translation' },
        ],
        lines: round('fox', 'a', 1, 8),
      })
      await expect(group(page, 'sentences').getByRole('heading', { level: 2 })).toHaveText('Sentences practiced: 1')
      await expect(group(page, 'articles').getByRole('heading', { level: 2 })).toHaveText('Texts finished: 1')
      await expect(group(page, 'articles')).toContainText('The Fox and the Grapes')
      await expect(group(page, 'articles')).not.toContainText('狐狸')
      await expect(page.locator('main, body').first()).not.toContainText('analysis.')
    })
  })
})

test('what is really typed in a sentence and in an article shows up here', async ({ page }) => {
  await page.goto('/sentences')
  const current = page.locator('[data-testid="sentence"][aria-current]')
  await expect(current).toBeVisible()
  const first = (await current.locator('p[lang="en"]').textContent())?.trim() ?? ''
  const [, second = ''] = first.split(' ')
  // One wrong key in the second word.
  await page.keyboard.type(`${first.split(' ')[0]} ${second[0]}${second[1] === 'q' ? 'z' : 'q'}`)
  // The word starts over.
  await expect(current.locator('[data-state="right"]')).toHaveCount(first.split(' ')[0].replace(/[^a-z]/gi, '').length)
  await page.keyboard.type(`${first.split(' ').slice(1).join(' ')} `)

  await page.goto('/articles')
  await page.getByRole('region', { name: '文章库' }).getByRole('listitem').filter({ hasText: '狐狸和葡萄' }).getByRole('button').click()
  await expect(current).toBeVisible()
  const line = (await current.locator('p[lang="en"]').textContent()) ?? ''
  await page.keyboard.type(`${line} `)

  await page.getByRole('link', { name: '查看数据统计' }).click()
  await expect(group(page, 'sentences').getByRole('heading', { name: '练过 1 句' })).toBeVisible()
  await expect(group(page, 'sentences')).toContainText('1句次')
  await expect(group(page, 'sentences').locator('li[data-tip]')).toHaveText([second.replace(/[^a-z]/gi, '')])
  await expect(group(page, 'articles').getByRole('heading', { name: '打过 1 篇文章' })).toBeVisible()
  await expect(group(page, 'articles')).toContainText('这一遍打到 13%')
  await expect(group(page, 'practice').getByRole('status')).toContainText('1 句，文章 1 句')
  await expect(group(page, 'practice').getByRole('status').getByRole('listitem')).toHaveText([second.replace(/[^a-z]/gi, '')])
  // Too few keys for the keyboard, and no words at all.
  await expect(group(page, 'keyboard')).toHaveCount(0)
  await expect(group(page, 'words')).toHaveCount(0)
})
