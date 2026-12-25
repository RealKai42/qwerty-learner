import { closeData, merge, openData, openDevice, readData, saveBackup } from './backup-helpers'
import { ID, type Row, choose, dict, readDicts, readIndex, wordId, words, writeDicts } from './custom-dict-helpers'
import { type Page, expect, readWord, test } from './setup'

const NAMES = ['ant', 'bee', 'cat', 'dog', 'eel', 'fox', 'gnu', 'hen']
const rows = (): Row[] =>
  NAMES.map((name, index) => ({ ...words()[0], id: wordId(index), name, trans: [`释义 ${name}`], chapter: 0, order: index }))

async function start(page: Page) {
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
}

/** Types the words one after the other, each of which has to be the one on show. */
async function type(page: Page, names: string[]) {
  for (const name of names) {
    await expect.poll(() => readWord(page)).toBe(name)
    await page.keyboard.type(name, { delay: 40 })
  }
}

async function edit(page: Page) {
  await page.goto(`/own-dict?id=${ID}`)
  await expect(page.getByRole('heading', { name: '医学词汇' })).toBeVisible()
}

async function remove(page: Page, name: string) {
  await page.getByRole('button', { name: `删除 ${name}`, exact: true }).click()
  await expect(page.getByRole('textbox', { name: `单词 ${name}`, exact: true })).toHaveCount(0)
}

async function add(page: Page, name: string) {
  await page.getByRole('textbox', { name: '新单词' }).fill(name)
  await page.getByRole('textbox', { name: /释义，不填/ }).fill('释义')
  await page.getByRole('button', { name: '添加' }).click()
  await expect(page.getByRole('textbox', { name: `单词 ${name}`, exact: true })).toBeVisible()
}

async function goBack(page: Page) {
  await page.getByRole('button', { name: '返回练习' }).click()
  await expect(page.getByText('按任意键继续')).toBeVisible()
}

/** The one record of the chapter, once it is finished. */
async function chapterRecord(page: Page): Promise<Row> {
  await expect.poll(async () => (await readData(page)).chapterRecords.length).toBe(1)
  return (await readData(page)).chapterRecords[0]
}

test.describe('a chapter whose words change halfway goes on where it was', () => {
  test.beforeEach(async ({ page }) => {
    await writeDicts(page, { dicts: [dict({ chapterNames: {} })], words: rows() })
    await choose(page)
    await start(page)
  })

  test('after a word was added, which comes last', async ({ page }) => {
    await type(page, NAMES.slice(0, 5))
    await expect.poll(() => readWord(page)).toBe('fox')
    await edit(page)
    await add(page, 'zebra')
    await goBack(page)
    await start(page)
    await type(page, ['fox', 'gnu', 'hen', 'zebra'])
    expect(await chapterRecord(page)).toMatchObject({
      wordCount: 9,
      wordNumber: 9,
      correctWordIndexes: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    })
  })

  test('after a typed one, the one on show and a later one were removed, with the mistakes at the right words', async ({ page }) => {
    await type(page, ['ant'])
    await expect.poll(() => readWord(page)).toBe('bee')
    await page.keyboard.type('x')
    // The word starts over after a mistake.
    await page.waitForTimeout(500)
    await type(page, ['bee', 'cat', 'dog'])
    await expect.poll(() => readWord(page)).toBe('eel')
    await edit(page)
    await remove(page, 'ant')
    await remove(page, 'eel')
    await remove(page, 'gnu')
    await goBack(page)
    // Also after the page is loaded again.
    await page.reload()
    await expect(page.getByText('按任意键继续')).toBeVisible()
    await start(page)
    await type(page, ['fox', 'hen'])
    // Of bee, cat, dog, fox and hen, the first had a mistake. The removed word was typed too.
    expect(await chapterRecord(page)).toMatchObject({ wordCount: 6, wordNumber: 5, wrongCount: 1, correctWordIndexes: [1, 2, 3, 4] })
  })

  test('after one was replaced, so that there are as many as before', async ({ page }) => {
    await type(page, ['ant', 'bee', 'cat'])
    await expect.poll(() => readWord(page)).toBe('dog')
    await edit(page)
    await remove(page, 'ant')
    await add(page, 'zebra')
    await goBack(page)
    await start(page)
    await type(page, ['dog', 'eel', 'fox', 'gnu', 'hen', 'zebra'])
    expect(await chapterRecord(page)).toMatchObject({ wordNumber: 8 })
  })

  test('after a typo in a typed word was corrected and another word was removed', async ({ page }) => {
    await type(page, ['ant', 'bee', 'cat'])
    await expect.poll(() => readWord(page)).toBe('dog')
    await edit(page)
    const field = page.getByRole('textbox', { name: '单词 bee', exact: true })
    await field.fill('beee')
    await field.press('Enter')
    await expect.poll(async () => (await readIndex(page))[0].renamed).toEqual({ bee: 'beee' })
    await remove(page, 'ant')
    await goBack(page)
    await start(page)
    // The corrected one was typed already, and is not a new word.
    await type(page, ['dog', 'eel', 'fox', 'gnu', 'hen'])
    expect(await chapterRecord(page)).toMatchObject({ wordNumber: 7 })
  })

  test('at the last word, after all those that were left have been removed', async ({ page }) => {
    await type(page, NAMES.slice(0, 6))
    await expect.poll(() => readWord(page)).toBe('gnu')
    await edit(page)
    await remove(page, 'gnu')
    await remove(page, 'hen')
    await goBack(page)
    await start(page)
    await type(page, ['fox'])
    expect(await chapterRecord(page)).toMatchObject({ wordNumber: 6 })
  })

  test('from the start, after all typed words have been removed', async ({ page }) => {
    await type(page, ['ant', 'bee'])
    await expect.poll(() => readWord(page)).toBe('cat')
    await edit(page)
    await remove(page, 'ant')
    await remove(page, 'bee')
    await page.getByRole('button', { name: '返回练习' }).click()
    await expect(page.getByText('按任意键开始')).toBeVisible()
    await start(page)
    await type(page, ['cat', 'dog'])
  })

  test('while another tab removes a word', async ({ page, context }) => {
    await type(page, ['ant', 'bee', 'cat'])
    await expect.poll(() => readWord(page)).toBe('dog')
    const other = await context.newPage()
    await edit(other)
    await page.bringToFront()
    await other.getByRole('button', { name: '删除 bee', exact: true }).dispatchEvent('click')
    await expect.poll(async () => (await readIndex(page))[0].chapterLengths).toEqual([7])
    await page.waitForTimeout(500)
    await expect.poll(() => readWord(page)).toBe('dog')
    if (await page.getByText(/按任意键/).isVisible()) await start(page)
    await type(page, NAMES.slice(3))
    expect(await chapterRecord(page)).toMatchObject({ wordCount: 8, wordNumber: 7 })
  })
})

test('a shuffled chapter goes on in its order after a word was removed', async ({ page }) => {
  await writeDicts(page, { dicts: [dict()], words: rows() })
  await page.addInitScript(() => localStorage.setItem('randomConfig', JSON.stringify({ isOpen: true })))
  await choose(page)
  await start(page)
  const typed: string[] = []
  for (let i = 0; i < 4; i += 1) {
    const name = await readWord(page)
    typed.push(name)
    await page.keyboard.type(name, { delay: 40 })
    await expect.poll(() => readWord(page)).not.toBe(name)
  }
  const next = await readWord(page)
  await edit(page)
  await remove(page, typed[1])
  await goBack(page)
  await expect.poll(() => readWord(page)).toBe(next)
  await start(page)
  const rest: string[] = []
  for (let i = 0; i < 4; i += 1) {
    const name = await readWord(page)
    rest.push(name)
    await page.keyboard.type(name, { delay: 40 })
    if (i < 3) await expect.poll(() => readWord(page)).not.toBe(name)
  }
  expect([...typed, ...rest].sort()).toEqual(NAMES)
})

test('the place comes along in a backup, and still fits after a word was removed on the other computer', async ({ page, browser }) => {
  await writeDicts(page, { dicts: [dict()], words: rows() })
  await choose(page)
  await start(page)
  await type(page, ['ant', 'bee', 'cat'])
  await expect.poll(() => readWord(page)).toBe('dog')
  await openData(page)
  const backup = await saveBackup(page)

  const other = await openDevice(browser)
  await openData(other)
  await merge(other, backup)
  await closeData(other)
  await expect.poll(() => readWord(other)).toBe('dog')
  await edit(other)
  await remove(other, 'bee')
  await goBack(other)
  await expect.poll(() => readWord(other)).toBe('dog')
  await other.context().close()
})

test('chapters without a name have their number everywhere, also those that were saved with an empty name', async ({ page }) => {
  const two = rows().map((row, index) => ({ ...row, chapter: index < 4 ? 0 : 1 }))
  await writeDicts(page, { dicts: [dict({ chapterNames: { 0: '' } })], words: two })
  expect((await readDicts(page)).dicts[0].chapterNames).toEqual({ 0: '' })
  await choose(page, 1)
  await expect(page.locator('header').getByText('第 2 章', { exact: true })).toBeVisible()

  await edit(page)
  await expect(page.getByText('第 1 章', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('第 2 章', { exact: true }).first()).toBeVisible()

  await page.goto('/gallery')
  await page.getByRole('radio', { name: '我的词库' }).click()
  await page.getByRole('button', { name: /医学词汇/ }).click()
  await expect(page.getByRole('dialog').getByRole('button', { name: /^第 1 章/ })).toBeVisible()
  await expect(page.getByRole('dialog').getByRole('button', { name: /^第 2 章/ })).toBeVisible()
})
