import type { Row } from './backup-helpers'
import { entry, openDevice, readData, writeData } from './backup-helpers'
import { ID, dict, words, writeDicts } from './custom-dict-helpers'
import { expect, readWord, test } from './setup'
import type { Browser } from '@playwright/test'
import { readFileSync } from 'node:fs'

// This dictionary once had the jack of a car for the name of a boy.
const DICT = 'jijiao9'
const OLD = '千斤顶'
const jack = entry('Jack', { dict: DICT, trans: [OLD], usphone: 'old', addedAt: 9 })

async function openWith(browser: Browser, wordBook: Row[], knownWords: Row[] = []) {
  const page = await openDevice(browser)
  await writeData(page, { wordBook, knownWords })
  return page
}

test('a word that was saved before its meaning was corrected has the corrected one', async ({ browser }) => {
  const page = await openWith(browser, [jack], [jack])
  const row = page.getByRole('listitem')
  await page.goto('/known-words')
  await expect(row).toContainText('杰克')
  await page.goto('/word-book')
  await expect(row).toContainText('杰克')
  await expect(row).not.toContainText(OLD)

  await page.getByRole('button', { name: '导出' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: /csv/ }).click()
  const csv = readFileSync(await (await download).path(), 'utf8')
  expect(csv).toContain('杰克')
  expect(csv).toContain('dʒæk')
  expect(csv).not.toContain(OLD)

  await page.getByRole('button', { name: '移除 Jack' }).click()
  await expect(row).toHaveCount(0)
  await page.getByRole('button', { name: '撤销' }).click()
  await expect(row).toContainText('杰克')

  await page.getByRole('button', { name: '开始练习' }).click()
  await expect.poll(() => readWord(page)).toBe('Jack')
  await expect(page.getByText('杰克（男子名）')).toBeVisible()
  // What is saved, and goes into the backups, is as it was.
  expect(await readData(page)).toMatchObject({ wordBook: [jack], knownWords: [jack] })
})

test('a word that its dictionary cannot explain keeps the saved meaning', async ({ browser }) => {
  const page = await openWith(browser, [
    entry('no dictionary', { dict: 'gone', trans: ['词典已删除'], addedAt: 3 }),
    entry('not in it', { trans: ['词典里没有'], addedAt: 2 }),
    { ...jack, addedAt: 1 },
  ])
  await page.goto('/word-book')
  const rows = page.getByRole('listitem')
  await expect(rows.nth(2)).toContainText('杰克')
  await expect(rows.nth(0)).toContainText('词典已删除')
  await expect(rows.nth(1)).toContainText('词典里没有')
  await page.getByRole('button', { name: '开始练习' }).click()
  await expect.poll(() => readWord(page)).toBe('no dictionary')
  await expect(page.getByText('词典已删除')).toBeVisible()
})

test('without the dictionary, the practice starts with the saved meaning', async ({ browser }) => {
  const page = await openWith(browser, [jack])
  await page.context().route('**/dicts/jiJiao7-1.json', (route) => route.abort())
  await page.goto('/word-book')
  await expect(page.getByRole('listitem')).toContainText(OLD)
  await page.getByRole('button', { name: '开始练习' }).click()
  await expect.poll(() => readWord(page)).toBe('Jack')
  await expect(page.getByText(OLD)).toBeVisible()
})

test('offline, the practice has the meaning that the page shows', async ({ browser }) => {
  const page = await openWith(browser, [jack])
  await page.goto('/word-book')
  await expect(page.getByRole('listitem')).toContainText('杰克')
  await page.context().route('**/dicts/jiJiao7-1.json', (route) => route.abort())
  await page.getByRole('button', { name: '开始练习' }).click()
  await expect.poll(() => readWord(page)).toBe('Jack')
  await expect(page.getByText('杰克（男子名）')).toBeVisible()
})

test('a dictionary that never answers does not hold up the practice', async ({ browser }) => {
  const page = await openWith(browser, [jack])
  await page.context().route('**/dicts/jiJiao7-1.json', () => undefined)
  await page.goto('/word-book')
  await page.getByRole('button', { name: '开始练习' }).click()
  await expect.poll(() => readWord(page)).toBe('Jack')
  await expect(page.getByText(OLD)).toBeVisible()
})

test('a word from a dictionary of the user follows what the user writes there', async ({ page }) => {
  await page.goto('/')
  const [word, ...others] = words()
  await writeDicts(page, {
    dicts: [dict()],
    words: [{ ...word, trans: ['水肿'] }, { ...others[0], deleted: true }, { ...others[1], trans: [] }, ...others.slice(2)],
  })
  await writeData(page, {
    wordBook: [
      entry('edema', { dict: ID, trans: ['写错了'], addedAt: 3 }),
      entry('biopsy', { dict: ID, trans: ['旧的'], addedAt: 2 }),
      entry('suture', { dict: ID, trans: ['清空了'], addedAt: 1 }),
    ],
  })
  await page.goto('/word-book')
  const rows = page.getByRole('listitem')
  await expect(rows.nth(0)).toContainText('水肿')
  // It was taken out of the dictionary, which still knows it for the records.
  await expect(rows.nth(1)).toContainText('释义 biopsy')
  await expect(rows.nth(2)).toContainText('suture')
  await expect(rows.nth(2)).not.toContainText('清空了')
})

test('a word that the user has removed and added again has the meaning of the new one', async ({ page }) => {
  await page.goto('/')
  const [word, other, ...others] = words()
  const removed = (row: Row, id: string, trans: string, updatedAt: number) => ({
    ...row,
    id: `${ID}:${id}`,
    trans: [trans],
    deleted: true,
    updatedAt,
  })
  await writeDicts(page, {
    dicts: [dict()],
    words: [
      { ...word, trans: ['新加的'] },
      removed(word, 'z1', '删掉的', 900),
      removed(other, 'z2', '先删掉的', 800),
      removed(other, 'z3', '后删掉的', 900),
      ...others,
    ],
  })
  await writeData(page, {
    wordBook: [entry('edema', { dict: ID, trans: ['删掉的'], addedAt: 2 }), entry('biopsy', { dict: ID, trans: ['先删掉的'], addedAt: 1 })],
  })
  await page.goto('/word-book')
  const rows = page.getByRole('listitem')
  await expect(rows.nth(0)).toContainText('新加的')
  await expect(rows.nth(1)).toContainText('后删掉的')
})
