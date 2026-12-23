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
  await expect(page.getByText('还没有错词')).toBeVisible()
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

test('the usual hours are only called so when most words are from them', async ({ page }) => {
  // Three of eight days are from 9 to 12 o'clock.
  await openWithRecords(
    page,
    [9, 10, 11, 1, 5, 14, 18, 22].map((hour, i) => ({ word: 'cancel', daysAgo: 10 - i, hour })),
  )
  await expect(page.getByRole('heading', { name: '9:00 到 12:00 练得最多' })).toBeVisible()
  await expect(page.getByText('38% 的单词是这段时间打的')).toBeVisible()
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
  // Enter leaves the page, but not from the calendar.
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
  // Enter leaves the page, but not from a button.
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
  await page.getByRole('button', { name: '查看数据统计' }).click()
  await page.getByRole('button', { name: '今日复习 1 词' }).click()
  await expect(page.getByText('看释义默写')).toBeVisible()
})
