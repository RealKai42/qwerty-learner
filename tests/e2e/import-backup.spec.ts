import { expect, test } from './setup'
import type { Page } from '@playwright/test'
import { gunzipSync, gzipSync } from 'node:zlib'

type Backup = {
  data: { data: { tableName: string; rows: Record<string, unknown>[] }[] }
  wordBook: Record<string, unknown>[]
}

/** Adds one finished chapter for every 20 words. The words tell the old records from the ones of the backup. */
async function addRecords(page: Page, count: number, word: string) {
  await page.evaluate(
    async ({ count, word }) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => resolve(open.result)
        open.onerror = () => reject(open.error)
      })
      const transaction = database.transaction(['wordRecords', 'chapterRecords'], 'readwrite')
      transaction.objectStore('wordRecords').clear()
      transaction.objectStore('chapterRecords').clear()
      for (let index = 0; index < count; index++) {
        const timeStamp = 1_700_000_000 + index
        transaction
          .objectStore('wordRecords')
          .add({ word, timeStamp, dict: 'cet4', chapter: 0, timing: [100], wrongCount: 0, mistakes: {} })
        if (index % 20 === 19) transaction.objectStore('chapterRecords').add({ dict: 'cet4', chapter: 0, timeStamp, wordRecordIds: [] })
      }
      await new Promise<void>((resolve, reject) => {
        transaction.oncomplete = () => resolve()
        transaction.onerror = () => reject(transaction.error)
      })
      database.close()
    },
    { count, word },
  )
}

async function readRecords(page: Page) {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('RecordDB')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    const readAll = (table: string) =>
      new Promise<{ word: string }[]>((resolve, reject) => {
        const request = database.transaction(table).objectStore(table).getAll()
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
    const [words, chapters] = [await readAll('wordRecords'), await readAll('chapterRecords')]
    database.close()
    return { names: [...new Set(words.map(({ word }) => word))], words: words.length, chapters: chapters.length }
  })
}

async function openData(page: Page) {
  await page.getByRole('button', { name: '打开设置对话框' }).click()
  await page.getByRole('tab', { name: '数据' }).click()
}

/** A backup with `count` records of the word "backup". Leaves 40 records of the word "current" on the page. */
async function prepare(page: Page, count: number): Promise<Backup> {
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await addRecords(page, count, 'backup')
  await openData(page)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出数据' }).click()
  const chunks: Buffer[] = []
  for await (const chunk of await (await download).createReadStream()) chunks.push(chunk as Buffer)
  await addRecords(page, 40, 'current')
  return JSON.parse(gunzipSync(Buffer.concat(chunks)).toString())
}

async function chooseBackup(page: Page, backup: Backup) {
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: '导入数据' }).click()
  await (await chooser).setFiles({ name: 'backup.gz', mimeType: 'application/gzip', buffer: gzipSync(JSON.stringify(backup)) })
}

const rowsOf = (backup: Backup, table: string) => backup.data.data.find(({ tableName }) => tableName === table)?.rows ?? []
const CURRENT = { names: ['current'], words: 40, chapters: 2 }

test('a backup replaces all records', async ({ page }) => {
  const backup = await prepare(page, 100)
  await chooseBackup(page, backup)
  await page.getByRole('button', { name: '导入并覆盖' }).click()
  await expect(page.getByText('导入完成')).toBeVisible()
  expect(await readRecords(page)).toEqual({ names: ['backup'], words: 100, chapters: 5 })
})

for (const table of ['wordRecords', 'chapterRecords']) {
  test(`a broken record in ${table} changes nothing`, async ({ page }) => {
    const backup = await prepare(page, 100)
    rowsOf(backup, table)[4].id = { broken: true }
    await chooseBackup(page, backup)
    await page.getByRole('button', { name: '导入并覆盖' }).click()
    await expect(page.getByRole('alert')).toContainText('导入失败')
    expect(await readRecords(page)).toEqual(CURRENT)

    // The next try does not stumble over the failed one.
    rowsOf(backup, table)[4].id = 5
    await chooseBackup(page, backup)
    await page.getByRole('button', { name: '导入并覆盖' }).click()
    await expect(page.getByText('导入完成')).toBeVisible()
    expect(await readRecords(page)).toEqual({ names: ['backup'], words: 100, chapters: 5 })
  })
}

test('a broken word in the word book is found before the import', async ({ page }) => {
  const backup = await prepare(page, 100)
  backup.wordBook = [{ language: 'en', notation: '' }]
  await chooseBackup(page, backup)
  await expect(page.getByRole('alert')).toContainText('现在的数据没有改变')
  await expect(page.getByRole('button', { name: '导入并覆盖' })).toBeHidden()
  expect(await readRecords(page)).toEqual(CURRENT)
})

test('a failed write changes nothing', async ({ page }) => {
  const backup = await prepare(page, 100)
  // As when the disk gets full while the records are replaced.
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<typeof put>) {
      if (this.transaction.db.name === 'RecordDB' && this.name === 'chapterRecords') {
        throw new DOMException('full', 'QuotaExceededError')
      }
      return put.apply(this, args)
    }
  })
  await chooseBackup(page, backup)
  await page.getByRole('button', { name: '导入并覆盖' }).click()
  await expect(page.getByRole('alert')).toContainText('导入失败')
  expect(await readRecords(page)).toEqual(CURRENT)
})

for (const table of ['wordRecords', 'chapterRecords']) {
  test(`closing the page while ${table} are replaced loses nothing`, async ({ page }) => {
    const backup = await prepare(page, 5000)
    // The first write to this table never ends, so that the page closes in the middle of the import.
    await page.evaluate((table) => {
      const state = window as Window & { __isStuck?: boolean }
      const put = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<typeof put>) {
        const request = put.apply(this, args)
        if (this.name === table && !state.__isStuck) {
          state.__isStuck = true
          const keepBusy = () => {
            this.count().onsuccess = keepBusy
          }
          keepBusy()
        }
        return request
      }
    }, table)
    await chooseBackup(page, backup)
    await page.getByRole('button', { name: '导入并覆盖' }).click()
    await page.waitForFunction(() => (window as Window & { __isStuck?: boolean }).__isStuck)

    const reopened = await page.context().newPage()
    await page.close()
    await reopened.goto('/')
    expect(await readRecords(reopened)).toEqual(CURRENT)
  })
}

test('a refresh in the middle of the import loses nothing', async ({ page }) => {
  const backup = await prepare(page, 5000)
  await chooseBackup(page, backup)
  await page.getByRole('button', { name: '导入并覆盖' }).click()
  await page.reload()
  // All or nothing, depending on how far it came.
  const { names, words } = await readRecords(page)
  expect([
    [['current'], 40],
    [['backup'], 5000],
  ]).toContainEqual([names, words])
})

test('a value of an unknown type is found before the import', async ({ page }) => {
  const backup = await prepare(page, 100)
  rowsOf(backup, 'wordRecords')[4].$types = { timing: 'somethingNew' }
  await chooseBackup(page, backup)
  await expect(page.getByRole('alert')).toContainText('现在的数据没有改变')
  expect(await readRecords(page)).toEqual(CURRENT)
})

test('a backup from before the reviews replaces the records', async ({ page }) => {
  const backup = await prepare(page, 100)
  backup.data.data = backup.data.data.filter(({ tableName }) => tableName !== 'reviewRecords')
  delete (backup as Partial<Backup>).wordBook
  await chooseBackup(page, backup)
  await page.getByRole('button', { name: '导入并覆盖' }).click()
  await expect(page.getByText('导入完成')).toBeVisible()
  expect(await readRecords(page)).toEqual({ names: ['backup'], words: 100, chapters: 5 })
})

test('every value comes back as it was', async ({ page }) => {
  await prepare(page, 1)
  const readTables = () =>
    page.evaluate(async () => {
      const database = await new Promise<IDBDatabase>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => resolve(open.result)
      })
      const rows = await Promise.all(
        ['wordRecords', 'reviewRecords'].map(
          (table) =>
            new Promise<Record<string, unknown>[]>((resolve) => {
              const request = database.transaction(table).objectStore(table).getAll()
              request.onsuccess = () => resolve(request.result)
            }),
        ),
      )
      database.close()
      const [[record], [review]] = rows
      const words = review.words as unknown[]
      return {
        keys: Object.keys(record).sort(),
        timing: (record.timing as unknown[]).map(String),
        mistakes: record.mistakes,
        chapter: record.chapter,
        dictation: String(record.dictation),
        escaped: record['a.b~c'] === undefined && 'a.b~c' in record,
        isSameWord: words.length === 3 && words[0] === words[2],
        words,
        order: 'order' in review,
      }
    })
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve) => {
      const open = indexedDB.open('RecordDB')
      open.onsuccess = () => resolve(open.result)
    })
    const transaction = database.transaction(['wordRecords', 'reviewRecords'], 'readwrite')
    transaction.objectStore('wordRecords').clear()
    transaction.objectStore('wordRecords').add({
      word: 'cancel',
      timeStamp: 1_700_000_000,
      dict: 'cet4',
      chapter: null,
      timing: [100, NaN, Infinity, undefined, -Infinity],
      wrongCount: 1,
      mistakes: { 1: ['x', '.'] },
      dictation: undefined,
      'a.b~c': undefined,
    })
    const word = { name: 'cancel', trans: ['取消'], notation: undefined }
    transaction
      .objectStore('reviewRecords')
      .add({
        dict: 'cet4',
        index: 0,
        createTime: 1,
        isFinished: false,
        words: [word, { name: 'govern', trans: [] }, word],
        order: undefined,
      })
    await new Promise((resolve) => (transaction.oncomplete = resolve))
    database.close()
  })
  const before = await readTables()
  expect(before.isSameWord).toBe(true)

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出数据' }).click()
  const file = await (await download).path()
  await addRecords(page, 40, 'current')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: '导入数据' }).click()
  await (await chooser).setFiles(file)
  await page.getByRole('button', { name: '导入并覆盖' }).click()
  await expect(page.getByText('导入完成')).toBeVisible()
  expect(await readTables()).toEqual(before)
})

test('another tab can go on during the import', async ({ page }) => {
  const backup = await prepare(page, 5000)
  const other = await page.context().newPage()
  await other.goto('/')
  await expect(other.getByText('按任意键开始')).toBeVisible()
  await chooseBackup(page, backup)
  await page.getByRole('button', { name: '导入并覆盖' }).click()
  await other.keyboard.press('Enter')
  await other.keyboard.type('cancel', { delay: 30 })
  await expect(page.getByText('导入完成')).toBeVisible()
  // The word of the other tab was saved before the import, and replaced, or after it.
  const { names, words } = await readRecords(page)
  expect([5000, 5001]).toContain(words)
  expect(names).toContain('backup')
  expect(names).not.toContain('current')
})
