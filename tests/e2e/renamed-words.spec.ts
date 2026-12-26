import type { Data, Row } from './backup-helpers'
import { DAY, START, entry, merge, openData, openDevice, readData, saveBackup, wordRecord, writeData } from './backup-helpers'
import { expect, readWord, test } from './setup'
import type { Browser, Page } from '@playwright/test'

// "achive" became "achieve" in this dictionary, which also had the word in the right spelling.
const DICT = 'English_II'
const TODAY = Math.floor(Date.now() / 1000)
const old = (more: Row = {}) => wordRecord('achive', TODAY - 3 * DAY, { dict: DICT, wrongCount: 1, mistakes: { 4: ['x'] }, ...more })
const current = (more: Row = {}) => wordRecord('achieve', TODAY - 2 * DAY, { dict: DICT, wrongCount: 1, mistakes: { 4: ['y'] }, ...more })

async function openWith(browser: Browser, data: Partial<Data>) {
  const page = await openDevice(browser)
  await writeData(page, data)
  return page
}

const readRecords = async (page: Page) => (await readData(page)).wordRecords.map((row) => ({ ...row, id: undefined }))

test('the error book shows one word for both spellings, and undoing the removal brings back the same records', async ({ browser }) => {
  // The misspelling of one dictionary can be a word of another.
  const records = [
    old(),
    current(),
    wordRecord('swan', TODAY, { dict: 'waiyan5-1', wrongCount: 1 }),
    wordRecord('swan', TODAY, { dict: 'cet6', wrongCount: 1 }),
  ]
  const page = await openWith(browser, { wordRecords: records })
  await page.goto('/error-book')
  const rows = page.getByRole('listitem')
  await expect(rows).toHaveCount(3)
  const row = rows.filter({ hasText: 'achieve' })
  await expect(row).toContainText('2 次')
  await expect(rows.filter({ hasText: 'swam' })).toHaveCount(1)
  await expect(rows.filter({ hasText: 'swan' })).toHaveCount(1)

  await page.getByRole('button', { name: '删除 swam 的错误记录' }).click()
  await expect(rows).toHaveCount(2)
  await expect(rows.filter({ hasText: 'swan' })).toHaveCount(1)
  await page.getByRole('button', { name: '删除 achieve 的错误记录' }).click()
  await expect(rows).toHaveCount(1)
  expect(await readRecords(page)).toEqual([records[3]])
  await page.getByRole('button', { name: '撤销' }).click()
  await expect(row).toContainText('2 次')
  expect(await readRecords(page)).toEqual([records[0], records[1], records[3]])
})

test('the practice of the mistakes has the corrected word', async ({ browser }) => {
  const page = await openWith(browser, { wordRecords: [old()] })
  await page.goto('/error-book')
  await page.getByRole('button', { name: '开始练习' }).click()
  await expect.poll(() => readWord(page)).toBe('achieve')
})

test('the daily review asks for the corrected word, once', async ({ browser }) => {
  const page = await openWith(browser, { wordRecords: [old(), current()] })
  await page.getByRole('button', { name: '今日复习 1 词' }).click()
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await expect.poll(() => readWord(page)).toBe('_'.repeat('achieve'.length))
  await page.keyboard.type('achieve', { delay: 40 })
  await expect(page.getByRole('region', { name: '练习结果' })).toBeVisible()
  await expect.poll(async () => (await readRecords(page)).map(({ word }) => word)).toEqual(['achive', 'achieve', 'achieve'])
})

test('a daily review from before the correction ends as finished', async ({ browser }) => {
  const page = await openWith(browser, { wordRecords: [current()] })
  await page.getByRole('button', { name: '今日复习 1 词' }).click()
  await expect.poll(() => readWord(page)).toBe('_'.repeat('achieve'.length))
  await page.evaluate(() =>
    ['wordBookPractice', 'dailyReview'].forEach((key) =>
      localStorage.setItem(key, (localStorage.getItem(key) ?? '').replaceAll('"achieve"', '"achive"')),
    ),
  )
  await page.reload()
  await expect.poll(() => readWord(page)).toBe('_'.repeat('achive'.length))
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await page.keyboard.type('achive', { delay: 40 })
  const result = page.getByRole('region', { name: '练习结果' })
  await expect(result).toContainText('今天练了 1 词')
  await expect(result).not.toContainText('还没复习')
  await expect(result.getByRole('button', { name: /再复习/ })).toHaveCount(0)
})

test('a backup from before the correction adds nothing the second time', async ({ browser }) => {
  const records = [old(), old({ timeStamp: START }), current()]
  const other = await openWith(browser, { wordRecords: records, wordBook: [entry('achive', { dict: DICT })] })
  await openData(other)
  const backup = await saveBackup(other)

  const page = await openWith(browser, { wordRecords: [current()] })
  await openData(page)
  await merge(page, backup)
  const merged = await readData(page)
  expect(merged.wordRecords).toHaveLength(3)
  await merge(page, backup)
  expect(await readData(page)).toEqual(merged)
  expect(merged.wordRecords.filter(({ word }) => word === 'achive')).toHaveLength(2)
})

test('a saved word is found under its corrected spelling, and is put back as it was', async ({ browser }) => {
  const saved = [entry('achive', { dict: DICT }), entry('cancel', { addedAt: 1 })]
  const page = await openWith(browser, { wordBook: saved })
  await page.goto('/word-book')
  const rows = page.getByRole('listitem')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('achieve')
  await page.getByRole('button', { name: '移除 achieve' }).click()
  await expect(rows).toHaveCount(1)
  await page.getByRole('button', { name: '撤销' }).click()
  await expect(rows).toHaveCount(2)
  expect((await readData(page)).wordBook).toEqual(expect.arrayContaining(saved))

  await page.getByRole('button', { name: '开始练习' }).click()
  await expect.poll(() => readWord(page)).toBe('achieve')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  const star = page.getByRole('button', { name: '移出生词本' })
  await expect(star).toBeVisible()
  await star.click()
  await expect(page.getByRole('button', { name: '加入生词本' })).toBeVisible()
  expect((await readData(page)).wordBook).toEqual([saved[1]])
})

test('a word saved in both spellings is listed and removed once', async ({ browser }) => {
  const saved = [entry('achieve', { dict: DICT }), entry('achive', { dict: DICT })]
  const page = await openWith(browser, { wordBook: saved })
  await page.goto('/word-book')
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await page.getByRole('button', { name: '移除 achieve' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(0)
  expect((await readData(page)).wordBook).toEqual([])
})

test('a known word is still skipped after the correction, and can be taken back', async ({ browser }) => {
  const page = await openDevice(browser)
  await page.evaluate(() => localStorage.setItem('hasKnownWords', 'true'))
  await writeData(page, { knownWords: [entry('frain', { dict: 'waiyan4-1' })] })
  const words = (await (await page.request.get('/dicts/waiyan-xin-4-1.json')).json()) as { name: string }[]
  const chapter = Math.floor(words.findIndex(({ name }) => name === 'train') / 20)
  await page.evaluate((chapter) => {
    localStorage.setItem('currentDict', JSON.stringify('waiyan4-1'))
    localStorage.setItem('currentChapter', JSON.stringify(chapter))
  }, chapter)
  await page.goto('/')
  await expect(page.getByRole('link', { name: /跳过 1 个熟词/ })).toBeVisible()

  await page.goto('/known-words')
  await page.getByRole('button', { name: '移除 train' }).click()
  await expect(page.getByText('还没有熟词')).toBeVisible()
  await page.getByRole('button', { name: '撤销' }).click()
  await expect(page.getByRole('listitem')).toContainText('train')
  expect((await readData(page)).knownWords).toEqual([entry('frain', { dict: 'waiyan4-1' })])
  await page.getByRole('button', { name: '移除 train' }).click()
  await expect(page.getByText('还没有熟词')).toBeVisible()
  await page.goto('/')
  await expect.poll(() => readWord(page)).not.toBe('')
  await expect(page.getByRole('link', { name: /个熟词/ })).toBeHidden()
})

test('a saved word is found after the reading of its kanji was corrected', async ({ browser }) => {
  // This dictionary once had the reading "kaku" for the corner, "kado", and still has another word with that name.
  const saved = [
    entry('kaku', { dict: 'japanese002-zh', language: 'romaji', notation: '角(かく)', addedAt: 2 }),
    entry('kaku', { dict: 'japanese002-zh', language: 'romaji', notation: '書(か)く', addedAt: 1 }),
  ]
  const page = await openWith(browser, { wordBook: saved, knownWords: saved })
  const rows = page.getByRole('listitem')
  await page.goto('/known-words')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('kado')
  await page.goto('/word-book')
  await expect(rows).toHaveCount(2)
  await expect(rows.last()).toContainText('kaku')
  await page.getByRole('button', { name: '移除 kado' }).click()
  await expect(rows).toHaveCount(1)
  expect((await readData(page)).wordBook).toEqual([saved[1]])
  await page.getByRole('button', { name: '撤销' }).click()
  await expect(rows).toHaveCount(2)
  expect((await readData(page)).wordBook).toEqual(expect.arrayContaining(saved))
})

test('a word that was written as one follows the correction to two, in the mistakes and in the word book', async ({ browser }) => {
  const dict = 'ielts_order'
  const page = await openWith(browser, {
    wordRecords: [wordRecord('aminoacid', TODAY, { dict, wrongCount: 1, mistakes: { 5: ['x'] } })],
    wordBook: [entry('aminoacid', { dict })],
  })
  for (const path of ['/word-book', '/error-book']) {
    await page.goto(path)
    await expect(page.getByRole('listitem')).toHaveCount(1)
    await expect(page.getByRole('listitem')).toContainText('amino acid')
    await expect(page.getByRole('listitem')).toContainText('氨基酸')
  }
  await page.getByRole('button', { name: '开始练习' }).click()
  await expect.poll(() => readWord(page)).toBe('amino acid')
})
