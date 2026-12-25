import type { BackupFile } from './backup-helpers'
import { type Page, expect } from './setup'

export type Row = Record<string, unknown>
export type Dicts = { dicts: Row[]; words: Row[] }
export type OwnBackup = BackupFile & { customDicts?: Dicts }

export const ID = 'my-0a1b2c3d4e5f'
export const wordId = (index: number) => `${ID}:${index.toString(36)}`
export const dict = (more: Row = {}): Row => ({
  id: ID,
  name: '医学词汇',
  description: '',
  language: 'en',
  languageCategory: 'en',
  chapterNames: { 0: 'Unit 1', 1: 'Unit 2' },
  createdAt: 1000,
  updatedAt: 1000,
  ...more,
})
export const NAMES = ['edema', 'biopsy', 'suture', 'sepsis', 'triage']
/** Three words in chapter 1, two in chapter 2. */
export const words = (): Row[] =>
  NAMES.map((name, index) => ({
    id: wordId(index),
    dict: ID,
    name,
    trans: [`释义 ${name}`],
    usphone: '',
    ukphone: '',
    chapter: index < 3 ? 0 : 1,
    order: index,
    updatedAt: 1000,
  }))

/** What the database of the dictionaries holds, in the order of the ids. */
export async function readDicts(page: Page): Promise<Dicts> {
  return page.evaluate(
    () =>
      new Promise<Dicts>((resolve, reject) => {
        const open = indexedDB.open('CustomDictDB')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const transaction = open.result.transaction(['dicts', 'words'])
          const dicts = transaction.objectStore('dicts').getAll()
          const words = transaction.objectStore('words').getAll()
          transaction.oncomplete = () => {
            open.result.close()
            resolve({ dicts: dicts.result, words: words.result })
          }
        }
      }),
  )
}

/** Puts rows into the database as the pages for editing will, and opens the site again, which reads them. */
export async function writeDicts(page: Page, { dicts, words }: Dicts) {
  if (page.url() === 'about:blank') {
    await page.goto('/')
    await expect(page.getByText('按任意键开始')).toBeVisible()
  }
  // The site makes the database when it opens.
  await expect.poll(() => page.evaluate(async () => (await indexedDB.databases()).map(({ name }) => name))).toContain('CustomDictDB')
  await page.evaluate(
    ({ dicts, words }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('CustomDictDB')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const transaction = open.result.transaction(['dicts', 'words'], 'readwrite')
          dicts.forEach((row) => transaction.objectStore('dicts').put(row))
          words.forEach((row) => transaction.objectStore('words').put(row))
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
          transaction.onabort = () => reject(transaction.error)
        }
      }),
    { dicts, words },
  )
  await page.reload()
  await expect(page.getByText(/按任意键(开始|继续)/)).toBeVisible()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('customDictIndex'))).toContain(String(dicts[0]?.id ?? '['))
}

/** Opens the dictionary at a chapter, as choosing it in the gallery does. The fixture sets CET-4 on every load, so this comes after it. */
export async function choose(page: Page, chapter = 0) {
  await page.addInitScript(
    ([id, chapter]) => {
      localStorage.setItem('currentDict', JSON.stringify(id))
      localStorage.setItem('currentChapter', String(chapter))
    },
    [ID, chapter] as const,
  )
  await page.reload()
  await expect(page.getByText('按任意键开始')).toBeVisible()
}

export const readIndex = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('customDictIndex') ?? '[]') as Row[])
export const currentDict = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('currentDict') ?? 'null'))
