import {
  type BackupFile,
  chooseBackup,
  closeData,
  merge,
  mergeButton,
  openData,
  openDevice,
  readData,
  saveBackup,
  undoButton,
} from './backup-helpers'
import { type Page, expect, readWord, test } from './setup'

type Row = Record<string, unknown>
type Dicts = { dicts: Row[]; words: Row[] }
type OwnBackup = BackupFile & { customDicts?: Dicts }

const ID = 'my-0a1b2c3d4e5f'
const wordId = (index: number) => `${ID}:${index.toString(36)}`
const dict = (more: Row = {}): Row => ({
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
const NAMES = ['edema', 'biopsy', 'suture', 'sepsis', 'triage']
/** Three words in chapter 1, two in chapter 2. */
const words = (): Row[] =>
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
async function readDicts(page: Page): Promise<Dicts> {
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
async function writeDicts(page: Page, { dicts, words }: Dicts) {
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
async function choose(page: Page, chapter = 0) {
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

const readIndex = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('customDictIndex') ?? '[]') as Row[])
const currentDict = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('currentDict') ?? 'null'))

async function save(page: Page): Promise<OwnBackup> {
  await openData(page)
  const backup = await saveBackup(page)
  await closeData(page)
  return backup
}

async function mergeIn(page: Page, backup: OwnBackup) {
  await openData(page)
  await merge(page, backup)
  await closeData(page)
}

test.describe('a dictionary of the user', () => {
  test('is practiced like one of the site, and its mistakes and records know it', async ({ page }) => {
    await writeDicts(page, { dicts: [dict()], words: words() })
    await choose(page)
    expect(await currentDict(page)).toBe(ID)

    await page.keyboard.press('Enter')
    await expect.poll(() => readWord(page)).toBe('edema')
    await expect(page.getByText('释义 edema')).toBeVisible()
    await page.keyboard.type('x')
    // The word shakes, and takes no letters until it is still.
    await page.waitForTimeout(600)
    for (const name of NAMES.slice(0, 3)) {
      await expect.poll(() => readWord(page)).toBe(name)
      await page.keyboard.type(name, { delay: 20 })
    }
    await expect.poll(async () => (await readData(page)).chapterRecords.length).toBe(1)
    const { wordRecords, chapterRecords } = await readData(page)
    expect(wordRecords.map(({ word, dict, chapter, wrongCount }) => [word, dict, chapter, wrongCount])).toEqual([
      ['edema', ID, 0, 1],
      ['biopsy', ID, 0, 0],
      ['suture', ID, 0, 0],
    ])
    expect(chapterRecords[0]).toMatchObject({ dict: ID, chapter: 0, wordNumber: 3 })

    await page.goto('/error-book')
    await expect(page.getByText('edema', { exact: true })).toBeVisible()
    await expect(page.getByText('释义 edema')).toBeVisible()
    await expect(page.getByText('医学词汇')).toBeVisible()
    await page.goto('/analysis')
    await expect(page.getByText('医学词汇').first()).toBeVisible()
  })

  test('opens at chapter 2 with the words of that chapter', async ({ page }) => {
    await writeDicts(page, { dicts: [dict()], words: words() })
    await choose(page, 1)
    await page.keyboard.press('Enter')
    await expect.poll(() => readWord(page)).toBe('sepsis')
  })

  test('keeps the chapters where they are when a word is removed', async ({ page }) => {
    const rows = words()
    rows[1] = { ...rows[1], deleted: true, updatedAt: 2000 }
    await writeDicts(page, { dicts: [dict()], words: rows })
    expect((await readIndex(page))[0].chapterLengths).toEqual([2, 2])
    await choose(page, 1)
    await page.keyboard.press('Enter')
    await expect.poll(() => readWord(page)).toBe('sepsis')
  })

  test('is known again after the copy for the pages is lost', async ({ page }) => {
    await writeDicts(page, { dicts: [dict()], words: words() })
    await page.evaluate(() => localStorage.removeItem('customDictIndex'))
    await page.reload()
    await expect.poll(async () => (await readIndex(page)).map(({ id }) => id)).toEqual([ID])
  })
})

test.describe('the backup with a dictionary of the user', () => {
  test('brings it to an empty browser, and opens it at the same place', async ({ page, browser }) => {
    await writeDicts(page, { dicts: [dict()], words: words() })
    await choose(page, 1)
    const backup = await save(page)
    expect(backup.customDicts?.words).toHaveLength(5)
    expect(backup.currentDict).toBe(ID)

    const other = await openDevice(browser)
    await mergeIn(other, backup)
    expect(await readDicts(other)).toEqual(await readDicts(page))
    expect(await currentDict(other)).toBe(ID)
    await other.reload()
    await other.keyboard.press('Enter')
    await expect.poll(() => readWord(other)).toBe('sepsis')

    // The same backup again has nothing new.
    const before = await readDicts(other)
    await mergeIn(other, backup)
    expect(await readDicts(other)).toEqual(before)
    await other.context().close()
  })

  test('two browsers that both changed it hold the same after merging each other', async ({ page, browser }) => {
    await writeDicts(page, { dicts: [dict()], words: words() })
    const other = await openDevice(browser)
    await mergeIn(other, await save(page))

    const base = words()
    // Here: a meaning, a removed word, a new word, a new name, and a meaning that the other one changes later.
    await writeDicts(page, {
      dicts: [dict({ name: '这里改的名字', updatedAt: 2000 })],
      words: [
        { ...base[0], trans: ['这里改的'], updatedAt: 2000 },
        { ...base[1], deleted: true, updatedAt: 2000 },
        { ...base[4], trans: ['这里先改'], updatedAt: 2000 },
        { ...base[0], id: `${ID}:here`, name: 'added-here', order: 5, chapter: 1, updatedAt: 2000 },
      ],
    })
    // There: another meaning, another removed word, another new word, and the later meaning. The word that was changed here
    // is removed there afterwards.
    await writeDicts(other, {
      dicts: [],
      words: [
        { ...base[2], trans: ['那边改的'], updatedAt: 3000 },
        { ...base[3], deleted: true, updatedAt: 3000 },
        { ...base[4], trans: ['那边后改'], updatedAt: 3000 },
        { ...base[0], deleted: true, updatedAt: 3500 },
        { ...base[0], id: `${ID}:there`, name: 'added-there', order: 5, chapter: 1, updatedAt: 3000 },
      ],
    })
    const [here, there] = [await save(page), await save(other)]
    const beforeMerge = await readDicts(other)
    await mergeIn(page, there)

    await openData(other)
    await merge(other, here)
    const merged = await readDicts(other)
    expect(merged).toEqual(await readDicts(page))
    const row = (id: string) => merged.words.find((word) => word.id === id)
    expect(merged.dicts[0].name).toBe('这里改的名字')
    expect(row(wordId(2))?.trans).toEqual(['那边改的'])
    expect(row(wordId(4))?.trans).toEqual(['那边后改'])
    expect([0, 1, 3].map((index) => row(wordId(index))?.deleted)).toEqual([true, true, true])
    expect(row(`${ID}:here`)).toBeTruthy()
    expect(row(`${ID}:there`)).toBeTruthy()
    expect((await readIndex(other))[0]).toMatchObject({ name: '这里改的名字', chapterLengths: [1, 3] })

    await undoButton(other).click()
    await expect.poll(() => readDicts(other)).toEqual(beforeMerge)
    await closeData(other)
    await other.context().close()
  })

  test('an older backup does not bring back a removed word or a removed dictionary', async ({ page }) => {
    await writeDicts(page, { dicts: [dict()], words: words() })
    const old = await save(page)

    await writeDicts(page, { dicts: [], words: [{ ...words()[0], deleted: true, updatedAt: 2000 }] })
    const withoutWord = await readDicts(page)
    await mergeIn(page, old)
    expect(await readDicts(page)).toEqual(withoutWord)

    await writeDicts(page, { dicts: [dict({ deletedAt: 3000, updatedAt: 3000 })], words: [] })
    const withoutDict = await readDicts(page)
    await mergeIn(page, old)
    expect(await readDicts(page)).toEqual(withoutDict)
    expect((await readIndex(page))[0].deletedAt).toBe(3000)
  })

  test('a backup from before the dictionaries is merged as always', async ({ page, browser }) => {
    await page.goto('/')
    const backup = await save(page)
    delete backup.customDicts
    const other = await openDevice(browser)
    await mergeIn(other, backup)
    expect((await readDicts(other)).dicts).toEqual([])
    await other.context().close()
  })

  const broken: [string, (dicts: Dicts) => void][] = [
    ['a word without a name', ({ words }) => (words[0].name = '')],
    ['the id of a dictionary of the site', ({ dicts }) => (dicts[0].id = 'cet4')],
    ['a word of a dictionary that is not in it', ({ words }) => (words[0].dict = 'my-000000000000')],
    ['words that are not a list', (dicts) => ((dicts as Row).words = {})],
    ['the same word twice', ({ words }) => words.push(words[0])],
    ['a time that is not a number', ({ words }) => (words[0].updatedAt = 'now')],
  ]
  for (const [name, breakIt] of broken) {
    test(`a backup with ${name} is refused, and nothing changes`, async ({ page, browser }) => {
      await writeDicts(page, { dicts: [dict()], words: words() })
      const backup = await save(page)
      breakIt(backup.customDicts as Dicts)

      const other = await openDevice(browser)
      await openData(other)
      await chooseBackup(other, backup)
      await expect(other.getByText(/无法读取/)).toBeVisible()
      await expect(mergeButton(other)).toBeHidden()
      expect((await readDicts(other)).dicts).toEqual([])
      expect(await readIndex(other)).toEqual([])
      await other.context().close()
    })
  }
})
