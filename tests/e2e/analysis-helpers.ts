import { type Page, expect } from './setup'

export type WordRecord = {
  word: string
  daysAgo: number
  hour?: number
  wrongCount?: number
  mistakes?: Record<number, string[]>
  timing?: number[]
  dict?: string
  chapter?: number | null
  dictation?: string
  isPhone?: boolean
}
export type ChapterRecord = {
  daysAgo: number
  chapter: number | null
  time: number
  wordCount?: number
  rightCount?: number
  dict?: string
  isPhone?: boolean
}

/** Opens the statistics with these records, oldest first. */
export async function openWithRecords(page: Page, words: WordRecord[], chapters: ChapterRecord[] = []) {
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
          words.forEach(({ word, daysAgo, hour = 20, wrongCount = 0, mistakes = {}, timing, dict = 'cet4', chapter = 0, ...more }) =>
            transaction.objectStore('wordRecords').add({
              ...more,
              word,
              dict,
              chapter,
              wrongCount,
              mistakes,
              timing: timing ?? Array(word.length - 1).fill(200),
              timeStamp: getTimeStamp(daysAgo, hour),
            }),
          )
          chapters.forEach(({ daysAgo, chapter, time, wordCount = 20, rightCount = 20, dict = 'cet4', ...more }) =>
            transaction.objectStore('chapterRecords').add({
              ...more,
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

export type Keys = { word: string; timing: number[]; mistakes?: Record<number, string[]>; isHidden?: true }
export type Typed = {
  daysAgo: number
  hour?: number
  mode?: 'copy' | 'cloze' | 'translation' | 'dictation'
  /** In milliseconds. */
  time?: number
  correctCount?: number
  wrongCount?: number
  mistakes?: { word: string; count: number; isPeeked?: boolean }[]
  keys?: Keys[]
  isPhone?: true
}
export type SentenceRecord = Typed & { word: string; dict?: string; isSkipped?: boolean }
export type ArticleRecord = Typed & { article: string; round: string; line: number }
export type ArticleProgress = { id: string; round: string; line: number; lineCount: number; typedCount: number; finishCount: number }
export type Texts = {
  sentences?: SentenceRecord[]
  lines?: ArticleRecord[]
  progress?: ArticleProgress[]
  /** Rows as they are, to see what the page does with broken ones. */
  rawSentences?: unknown[]
  rawLines?: unknown[]
}

/** Adds typed sentences, of the dictionaries and of articles, and opens the statistics. Each is 60 keys in 12 seconds. */
export async function openWithTexts(page: Page, texts: Texts, words: WordRecord[] = [], chapters: ChapterRecord[] = []) {
  const errors = await openWithRecords(page, words, chapters)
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

/** A whole article, typed in one round, each sentence in the given seconds. */
export const round = (article: string, name: string, daysAgo: number, lineCount: number, seconds = 12, more: Partial<Typed> = {}) =>
  Array.from({ length: lineCount }, (_, line): ArticleRecord => ({ article, round: name, line, daysAgo, time: seconds * 1000, ...more }))
