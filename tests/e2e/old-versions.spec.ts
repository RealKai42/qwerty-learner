import { type Data, openData, readData, rowsOf, saveBackup } from './backup-helpers'
import { type Dicts, readDicts } from './custom-dict-helpers'
import { type Page, expect, readWord, test } from './setup'
import type { Browser } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'

// What real versions of the site left in the browser of someone who practiced on them: chapter 1 of CET-4 with two mistakes,
// and three words of chapter 2 with one mistake. scripts/save-visitor.js adds the copy of a release. The old copies stay as they
// are, because people come back after months.
const FOLDER = 'tests/e2e/fixtures/visitors'

type Row = Record<string, unknown>
type Visitor = {
  nextWord: string
  localStorage: Record<string, string>
  databases: {
    name: string
    version: number
    stores: {
      name: string
      keyPath: string | null
      autoIncrement: boolean
      indexes: { name: string; keyPath: string | string[]; unique: boolean; multiEntry: boolean }[]
      rows: Row[]
    }[]
  }[]
}

/** A browser that comes back to the site, with what an old version has left in it. */
async function comeBack(browser: Browser, visitor: Visitor): Promise<Page> {
  const context = await browser.newContext()
  const page = await context.newPage()
  // A file of the site that runs nothing.
  await page.goto('/robots.txt')
  await page.evaluate(async ({ localStorage: storage, databases }) => {
    Object.entries(storage).forEach(([key, value]) => localStorage.setItem(key, value))
    for (const { name, version, stores } of databases) {
      await new Promise<void>((resolve, reject) => {
        const open = indexedDB.open(name, version)
        open.onerror = () => reject(open.error)
        open.onupgradeneeded = () =>
          stores.forEach(({ name, keyPath, autoIncrement, indexes, rows }) => {
            const store = open.result.createObjectStore(name, { keyPath, autoIncrement })
            indexes.forEach(({ name, keyPath, ...options }) => store.createIndex(name, keyPath, options))
            rows.forEach((row) => store.add(row))
          })
        open.onsuccess = () => {
          open.result.close()
          resolve()
        }
      })
    }
  }, visitor)
  await page.goto('/')
  await expect(page.getByText(/按任意键(开始|继续)/)).toBeVisible()
  return page
}

const readRows = (visitor: Visitor, database: string, store: string) =>
  visitor.databases.find(({ name }) => name === database)?.stores.find(({ name }) => name === store)?.rows ?? []

const readOldData = (visitor: Visitor): Data => ({
  wordRecords: readRows(visitor, 'RecordDB', 'wordRecords'),
  chapterRecords: readRows(visitor, 'RecordDB', 'chapterRecords'),
  reviewRecords: readRows(visitor, 'RecordDB', 'reviewRecords'),
  wordBook: readRows(visitor, 'WordBookDB', 'words'),
  knownWords: readRows(visitor, 'KnownWordsDB', 'words'),
})

const readOldDicts = (visitor: Visitor): Dicts => ({
  dicts: readRows(visitor, 'CustomDictDB', 'dicts'),
  words: readRows(visitor, 'CustomDictDB', 'words'),
})

for (const file of readdirSync(FOLDER)) {
  const visitor: Visitor = JSON.parse(readFileSync(`${FOLDER}/${file}`, 'utf-8'))
  const oldData = readOldData(visitor)
  const oldDicts = readOldDicts(visitor)

  test.describe(`someone who was here on ${file.replace('.json', '')}`, () => {
    test('finds all records on every page, and none of them is changed', async ({ browser }) => {
      expect(oldData.wordRecords).toHaveLength(22)
      expect(oldData.chapterRecords).toHaveLength(1)
      const page = await comeBack(browser, visitor)

      // The database of a list is made by its first visit.
      for (const [path, name] of [
        ['/word-book', 'WordBookDB'],
        ['/known-words', 'KnownWordsDB'],
      ]) {
        await page.goto(path)
        await expect.poll(async () => (await page.evaluate(() => indexedDB.databases())).map((database) => database.name)).toContain(name)
      }
      for (const { name } of oldData.knownWords) await expect(page.getByText(String(name), { exact: true })).toBeVisible()
      await page.goto('/word-book')
      for (const { name } of oldData.wordBook) await expect(page.getByText(String(name), { exact: true })).toBeVisible()

      await page.goto('/error-book')
      const mistaken = oldData.wordRecords.filter(({ wrongCount }) => Number(wrongCount) > 0)
      expect(mistaken).toHaveLength(3)
      await expect(page.getByRole('listitem')).toHaveCount(3)
      for (const { word } of mistaken) await expect(page.getByText(String(word), { exact: true })).toBeVisible()

      await page.goto('/analysis')
      await expect(page.getByRole('main')).toContainText('22')
      await page.goto('/gallery')
      await expect(page.getByText('CET-4', { exact: true }).first()).toBeVisible()
      for (const path of ['/sentences', '/articles', '/about/']) {
        await page.goto(path)
        await expect(page.getByRole('heading').first()).toBeVisible()
      }

      await page.goto('/')
      await expect(page.getByText(/按任意键(开始|继续)/)).toBeVisible()
      expect(await readData(page)).toEqual({ ...oldData, cards: [] })
    })

    test('goes on in the same chapter, and the new records join the old ones', async ({ browser }) => {
      const page = await comeBack(browser, visitor)
      await expect(page.locator('header').getByRole('button', { name: '第 2 章' })).toBeVisible()
      // The first version did not save the word in the chapter.
      const isWordSaved = 'chapterProgress' in visitor.localStorage
      const firstOfChapter = String(oldData.wordRecords.find(({ chapter }) => chapter === 1)?.word)
      const next = isWordSaved ? visitor.nextWord : firstOfChapter
      await expect.poll(() => readWord(page)).toBe(next)

      await page.keyboard.press('Enter')
      await page.keyboard.type(next, { delay: 60 })
      await expect.poll(() => readWord(page)).not.toBe(next)
      await expect.poll(async () => (await readRecords(page)).length).toBe(23)
      const records = await readRecords(page)
      expect(records.slice(0, 22)).toEqual(oldData.wordRecords)
      expect(records[22]).toMatchObject({ word: next, dict: 'cet4', chapter: 1, wrongCount: 0 })

      await openData(page)
      const backup = await saveBackup(page)
      expect(rowsOf(backup, 'wordRecords')).toHaveLength(23)
      expect(rowsOf(backup, 'chapterRecords')).toHaveLength(1)
    })

    if (oldDicts.dicts.length > 0) {
      test('finds the own dictionary with its words and its chapters', async ({ browser }) => {
        const page = await comeBack(browser, visitor)
        await page.goto('/gallery')
        await page.getByRole('radio', { name: '我的词库' }).click()
        await page.getByRole('button', { name: /医学词汇.*3 词/ }).click()
        await page.getByRole('link', { name: '编辑' }).click()
        for (const { name, trans } of oldDicts.words) {
          await expect(page.getByRole('textbox', { name: `${name} 的释义`, exact: true })).toHaveValue((trans as string[]).join('；'))
        }
        expect(await readDicts(page)).toEqual(oldDicts)

        await page.goto('/gallery')
        await page.getByRole('radio', { name: '我的词库' }).click()
        await page.getByRole('button', { name: /医学词汇.*3 词/ }).click()
        await page.getByRole('button', { name: /Unit 2/ }).click()
        await expect(page.locator('header').getByRole('button', { name: 'Unit 2' })).toBeVisible()
        await expect.poll(() => readWord(page)).toBe('suture')
      })
    }
  })
}

const readRecords = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Row[]>((resolve, reject) => {
        const open = indexedDB.open('RecordDB')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const request = open.result.transaction('wordRecords').objectStore('wordRecords').getAll()
          request.onsuccess = () => {
            open.result.close()
            resolve(request.result)
          }
        }
      }),
  )
