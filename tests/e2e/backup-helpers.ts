import { type Page, expect } from './setup'
import type { Browser } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'

export type Row = Record<string, unknown>
export type BackupFile = {
  data: { data: { tableName: string; inbound: boolean; rows: Row[] }[] }
  wordBook?: Row[]
  knownWords?: Row[]
  currentDict?: string
  places?: Record<string, Row>
  settings?: Row
  exportedAt?: number
}
export type Data = {
  wordRecords: Row[]
  chapterRecords: Row[]
  reviewRecords: Row[]
  wordBook: Row[]
  knownWords: Row[]
  cards: Row[]
}

export const DAY = 86_400
/** Within the last weeks, so that the review has something to do. */
export const START = Math.floor(Date.now() / 1000) - 60 * DAY

export const wordRecord = (word: string, timeStamp: number, more: Row = {}): Row => ({
  word,
  timeStamp,
  dict: 'cet4',
  chapter: 0,
  timing: [100, 120],
  wrongCount: 0,
  mistakes: {},
  ...more,
})
/** An answer on a card. */
export const cardRecord = (word: string, timeStamp: number, more: Row = {}): Row => ({
  // As the site makes them: in the order of the time.
  id: `${(timeStamp * 1000).toString(36).padStart(9, '0')}-${word}`,
  word,
  dict: 'cet4',
  timeStamp,
  isRecalled: true,
  askedAs: 'look',
  ...more,
})
export const chapterRecord = (timeStamp: number, wordRecordIds: number[], more: Row = {}): Row => ({
  dict: 'cet4',
  chapter: 0,
  timeStamp,
  time: 60,
  correctCount: 100,
  wrongCount: 0,
  wordCount: 20,
  correctWordIndexes: [0, 1],
  wordNumber: 20,
  wordRecordIds,
  ...more,
})
export const entry = (name: string, more: Row = {}): Row => ({
  name,
  notation: '',
  trans: ['释义'],
  usphone: '',
  ukphone: '',
  language: 'en',
  languageCategory: 'en',
  dict: 'cet4',
  addedAt: 1_700_000_000_000,
  ...more,
})

/** A browser with a storage of its own, as on another computer. Nothing is saved in it before. */
export async function openDevice(browser: Browser, path = '/'): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, hasTouch: false })
  await context.route('**/dict.youdao.com/**', (route) => route.abort())
  const page = await context.newPage()
  await page.goto(path)
  await expect(page.getByText('按任意键开始')).toBeVisible()
  return page
}

export async function readData(page: Page): Promise<Data> {
  return page.evaluate(async () => {
    // Each one is made by the first page that asks for it.
    const made = new Set((await indexedDB.databases()).map(({ name }) => name))
    const read = (name: string, tables: string[]) =>
      new Promise<Row[][]>((resolve, reject) => {
        if (!made.has(name)) return resolve(tables.map(() => []))
        const open = indexedDB.open(name)
        open.onerror = () => reject(open.error)
        open.onsuccess = async () => {
          const store = open.result.transaction(tables)
          const rows = await Promise.all(
            tables.map(
              (table) =>
                new Promise<Row[]>((resolve) => {
                  const request = store.objectStore(table).getAll()
                  request.onsuccess = () => resolve(request.result)
                }),
            ),
          )
          open.result.close()
          resolve(rows)
        }
      })
    type Row = Record<string, unknown>
    const [wordRecords, chapterRecords, reviewRecords] = await read('RecordDB', ['wordRecords', 'chapterRecords', 'reviewRecords'])
    const [wordBook] = await read('WordBookDB', ['words'])
    const [knownWords] = await read('KnownWordsDB', ['words'])
    const [cards] = await read('CardDB', ['records'])
    return { wordRecords, chapterRecords, reviewRecords, wordBook, knownWords, cards }
  })
}

/** The practice records in the database, as they are at this moment. */
export const readTable = <T = Row>(page: Page, name: 'wordRecords' | 'chapterRecords'): Promise<T[]> =>
  page.evaluate(
    (name) =>
      new Promise<T[]>((resolve, reject) => {
        const open = indexedDB.open('RecordDB')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const request = open.result.transaction(name).objectStore(name).getAll()
          request.onsuccess = () => {
            open.result.close()
            resolve(request.result)
          }
        }
      }),
    name,
  )

/** Replaces the given lists, and opens the page again. */
/** Without a wait for the page of a computer. */
export async function addData(page: Page, data: Partial<Data>) {
  await page.evaluate(async (data) => {
    const stores: Record<string, [string, string]> = {
      wordRecords: ['RecordDB', 'wordRecords'],
      chapterRecords: ['RecordDB', 'chapterRecords'],
      reviewRecords: ['RecordDB', 'reviewRecords'],
      wordBook: ['WordBookDB', 'words'],
      knownWords: ['KnownWordsDB', 'words'],
      cards: ['CardDB', 'records'],
    }
    for (const [key, rows] of Object.entries(data)) {
      const [name, table] = stores[key]
      await new Promise<void>((resolve, reject) => {
        const open = indexedDB.open(name)
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const transaction = open.result.transaction(table, 'readwrite')
          transaction.objectStore(table).clear()
          rows.forEach((row) => transaction.objectStore(table).add(row))
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
          transaction.onabort = () => reject(transaction.error)
        }
      })
    }
  }, data)
  await page.reload()
}

export async function writeData(page: Page, data: Partial<Data>) {
  await addData(page, data)
  await expect(page.getByText('按任意键开始')).toBeVisible()
}

/** Without the statistics of the visits. */
export const readStorage = (page: Page) =>
  page.evaluate(
    () => Object.fromEntries(Object.entries(localStorage).filter(([key]) => !/^(__mp|mp_)/.test(key))) as Record<string, string>,
  )

export async function openData(page: Page) {
  await page.getByRole('button', { name: '打开设置对话框' }).click()
  await page.getByRole('tab', { name: '数据' }).click()
}

export async function closeData(page: Page) {
  await page.keyboard.press('Escape')
  // The page takes no keys before the dialog has faded out.
  await expect(page.getByRole('dialog', { includeHidden: true })).toHaveCount(0)
}

/** Saves a backup in the open settings. */
export async function saveBackup(page: Page): Promise<BackupFile> {
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '存一份' }).click()
  const file = await (await download).path()
  return JSON.parse(gunzipSync(readFileSync(file)).toString())
}

export async function chooseFile(page: Page, buffer: Buffer) {
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: '选择文件', exact: true }).click()
  await (await chooser).setFiles({ name: 'backup.gz', mimeType: 'application/gzip', buffer })
}

export const chooseBackup = (page: Page, backup: BackupFile) => chooseFile(page, gzipSync(JSON.stringify(backup)))
export const mergeButton = (page: Page) => page.getByRole('button', { name: '合并', exact: true })
export const undoButton = (page: Page) => page.getByRole('button', { name: '撤销', exact: true })

/** Merges a backup in the open settings, and waits until it is done. */
export async function merge(page: Page, backup: BackupFile) {
  await chooseBackup(page, backup)
  await mergeButton(page).click()
  await expect(page.getByText(/已合并|这里都已经有了/).first()).toBeVisible({ timeout: 60_000 })
}

export const rowsOf = (backup: BackupFile, table: string) => backup.data.data.find(({ tableName }) => tableName === table)?.rows ?? []

/** The records without their ids, which differ between browsers. A chapter names the words instead of their ids. */
export function toContent({ wordRecords, chapterRecords, reviewRecords, wordBook, knownWords }: Data) {
  const words = new Map(wordRecords.map(({ id, word, timeStamp }) => [id, `${word}@${timeStamp}`]))
  const strip = (row: Row) => ({ ...row, id: undefined })
  return {
    wordRecords: wordRecords.map(strip),
    chapterRecords: chapterRecords.map((row) => ({
      ...strip(row),
      wordRecordIds: (row.wordRecordIds as number[]).map((id) => words.get(id)),
    })),
    reviewRecords: reviewRecords.map(strip).sort((a, b) => Number(a.createTime) - Number(b.createTime)),
    wordBook,
    knownWords,
  }
}
