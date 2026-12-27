import { chooseBackup, closeData, merge, mergeButton, openData, openDevice, readData, saveBackup, undoButton } from './backup-helpers'
import {
  ID,
  NAMES,
  type OwnBackup,
  type Row,
  choose,
  currentDict,
  dict,
  readDicts,
  readIndex,
  wordId,
  words,
  writeDicts,
} from './custom-dict-helpers'
import { type Page, expect, readWord, test } from './setup'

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

  test('a word without its dictionary does not keep the rest from being restored', async ({ page, browser }) => {
    await writeDicts(page, { dicts: [dict()], words: words() })
    const backup = await save(page)
    backup.customDicts?.words.push({ ...words()[0], id: 'my-000000000000:0', dict: 'my-000000000000' })
    const other = await openDevice(browser)
    await mergeIn(other, backup)
    expect((await readDicts(other)).words).toHaveLength(5)
    await other.context().close()
  })

  const broken: [string, (dicts: Dicts) => void][] = [
    ['a word without a name', ({ words }) => (words[0].name = '')],
    ['the id of a dictionary of the site', ({ dicts }) => (dicts[0].id = 'cet4')],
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

test('the open chapter keeps its words when a merge takes one out of the chapter before', async ({ page }) => {
  await writeDicts(page, { dicts: [dict()], words: words() })
  // A browser without records takes the place of the backup.
  await choose(page, 1)
  const backup = await save(page)
  const row = backup.customDicts?.words.find(({ name }) => name === 'biopsy') as Row
  Object.assign(row, { deleted: true, updatedAt: 2000 })

  await mergeIn(page, backup)
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  for (const name of ['sepsis', 'triage']) {
    await expect.poll(() => readWord(page)).toBe(name)
    await page.keyboard.type(name, { delay: 30 })
  }
  await expect.poll(async () => (await readData(page)).chapterRecords).toMatchObject([{ dict: ID, chapter: 1, wordNumber: 2 }])
})

test('an open practice page in another tab leaves a new dictionary in use', async ({ page, context }) => {
  // The practice of the site, without the fixture that sets CET-4 on every load.
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.getByText('按任意键开始')).toBeVisible()

  await page.goto('/import-dict')
  await page.getByRole('textbox', { name: '单词表' }).fill('edema 水肿\nbiopsy 活检')
  await page.getByRole('button', { name: '下一步' }).click()
  await page.getByRole('textbox', { name: '词库名称' }).fill('医学词汇')
  await page.getByRole('button', { name: /^保存 2 个词/ }).click()
  await expect(page.getByText('按任意键开始')).toBeVisible()
  // Longer than the values take to go from tab to tab and back.
  await page.waitForTimeout(2500)
  expect(await currentDict(page)).toMatch(/^my-/)
  await expect(page.getByRole('link', { name: '医学词汇' })).toBeVisible()
  await expect(other.getByRole('link', { name: '医学词汇' })).toBeVisible()
  await page.bringToFront()
  await page.keyboard.press('Enter')
  await expect.poll(() => readWord(page)).toBe('edema')
})

test('without room in localStorage, the dictionary in use is found in the database', async ({ page }) => {
  await writeDicts(page, { dicts: [dict()], words: words() })
  await page.addInitScript((id) => {
    localStorage.removeItem('customDictIndex')
    localStorage.setItem('currentDict', JSON.stringify(id))
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === 'customDictIndex') throw new DOMException('Full', 'QuotaExceededError')
      setItem.call(this, key, value)
    }
  }, ID)
  await page.reload()
  await expect(page.getByRole('link', { name: '医学词汇' })).toBeVisible()
  await page.waitForTimeout(500)
  expect(await currentDict(page)).toBe(ID)
  await page.locator('a[href="/gallery"]').first().click()
  await page.getByRole('radio', { name: '我的词库' }).click()
  await expect(page.getByRole('button', { name: /^医学词汇/ })).toBeVisible()
})

test('a merge that is taken back while its dictionary is in use goes back to one of the site', async ({ browser }) => {
  const source = await openDevice(browser)
  await writeDicts(source, { dicts: [dict()], words: words() })
  await source.evaluate((id) => localStorage.setItem('currentDict', JSON.stringify(id)), ID)
  await source.reload()
  const backup = await save(source)
  await source.context().close()

  const other = await openDevice(browser)
  await openData(other)
  await merge(other, backup)
  await closeData(other)
  await expect(other.getByRole('link', { name: '医学词汇' })).toBeVisible()
  await openData(other)
  await undoButton(other).click()
  await closeData(other)
  await expect(other.getByRole('link', { name: 'CET-4' })).toBeVisible()
  await expect.poll(() => currentDict(other)).toBe('cet4')
  await other.context().close()
})

test('a spelling that was corrected on one computer stays after a later change of the meaning on another', async ({ page, browser }) => {
  // On this one the typo was corrected at 2000. On the other one, only the meaning was, at 3000.
  const [first, ...rest] = words()
  const corrected = { ...first, name: 'edema', oldNames: ['edemma'], nameAt: 2000, updatedAt: 2000 }
  await writeDicts(page, { dicts: [dict()], words: [corrected, ...rest] })
  const other = await openDevice(browser)
  await writeDicts(other, { dicts: [dict()], words: [{ ...first, name: 'edemma', trans: ['水肿'], updatedAt: 3000 }, ...rest] })

  const [mine, theirs] = [await save(page), await save(other)]
  await mergeIn(page, theirs)
  await mergeIn(other, mine)
  const united = { name: 'edema', trans: ['水肿'], oldNames: ['edemma'], nameAt: 2000, updatedAt: 3000 }
  expect((await readDicts(page)).words[0]).toMatchObject(united)
  expect((await readDicts(other)).words[0]).toMatchObject(united)
  expect((await readIndex(other))[0].renamed).toEqual({ edemma: 'edema' })
  await other.context().close()
})

test('the same word that two computers have added is there once after merging, and taking it back works', async ({ page, browser }) => {
  const added = (suffix: string, trans: string, updatedAt: number): Row => ({
    ...{ ...words()[0], id: `${ID}:${suffix}`, name: 'stent', trans: [trans], chapter: 1, order: 5, updatedAt },
  })
  await writeDicts(page, { dicts: [dict()], words: [...words(), added('aaa', '支架', 2000)] })
  const other = await openDevice(browser)
  await writeDicts(other, { dicts: [dict()], words: [...words(), added('bbb', '血管支架', 3000)] })
  const [mine, theirs] = [await save(page), await save(other)]
  const before = await readDicts(page)

  await mergeIn(other, mine)
  await openData(page)
  await merge(page, theirs)
  const live = async (page: Page) => (await readDicts(page)).words.filter(({ name, deleted }) => name === 'stent' && !deleted)
  expect(await live(page)).toMatchObject([{ trans: ['血管支架'] }])
  expect(await readDicts(page)).toEqual(await readDicts(other))
  await undoButton(page).click()
  await expect.poll(() => readDicts(page)).toEqual(before)
  await other.context().close()
})

test('a backup whose place is in a dictionary that was deleted here does not open it', async ({ browser }) => {
  const source = await openDevice(browser)
  await writeDicts(source, { dicts: [dict()], words: words() })
  await source.evaluate((id) => localStorage.setItem('currentDict', JSON.stringify(id)), ID)
  await source.reload()
  const backup = await save(source)
  await source.context().close()
  expect(backup.currentDict).toBe(ID)

  const other = await openDevice(browser)
  await writeDicts(other, { dicts: [dict({ deletedAt: 3000, updatedAt: 3000 })], words: words() })
  await mergeIn(other, backup)
  expect(await currentDict(other)).not.toBe(ID)
  await expect(other.getByRole('link', { name: 'CET-4' })).toBeVisible()
  await other.context().close()
})

test('the records can be saved when the dictionaries can not be read, and the page says what is missing', async ({ page }) => {
  await writeDicts(page, { dicts: [dict()], words: words() })
  await page.addInitScript(() => {
    // WebKit can forget what was changed on indexedDB itself.
    const { open } = IDBFactory.prototype
    IDBFactory.prototype.open = function (name: string, version?: number) {
      if (name === 'CustomDictDB') throw new DOMException('Broken', 'UnknownError')
      return open.call(this, name, version)
    }
  })
  await page.reload()
  const backup = await save(page)
  expect(backup.data.data.map(({ tableName }) => tableName)).toContain('wordRecords')
  expect(backup.customDicts).toBeUndefined()
  await expect(page.getByText('这份备份里没有词库')).toBeVisible()
})

test('a word that was replaced on one computer keeps its own meaning, whatever another did to the old one', async ({ page, browser }) => {
  await writeDicts(page, { dicts: [dict()], words: words() })
  const other = await openDevice(browser)

  // Through the page here, as a user does it.
  await page.goto(`/own-dict?id=${ID}`)
  await page.getByRole('textbox', { name: '单词 edema', exact: true }).fill('lancet')
  await page.getByRole('textbox', { name: '单词 edema', exact: true }).press('Enter')
  await page.getByRole('textbox', { name: 'lancet 的释义', exact: true }).fill('柳叶刀')
  await expect.poll(async () => (await readDicts(page)).words.find(({ name }) => name === 'lancet')?.trans).toEqual(['柳叶刀'])
  await page.goto('/')
  // There the meaning of the old word is changed, and later.
  const [first, ...rest] = words()
  await writeDicts(other, { dicts: [dict()], words: [{ ...first, trans: ['浮肿'], updatedAt: Date.now() + 60_000 }, ...rest] })

  const [mine, theirs] = [await save(page), await save(other)]
  await mergeIn(page, theirs)
  await mergeIn(other, mine)
  for (const device of [page, other]) {
    const live = (await readDicts(device)).words.filter(({ deleted, chapter }) => !deleted && chapter === 0)
    expect(live.map(({ name, trans }) => [name, trans])).toEqual([
      ['lancet', ['柳叶刀']],
      ['biopsy', ['释义 biopsy']],
      ['suture', ['释义 suture']],
    ])
  }
  expect(await readDicts(page)).toEqual(await readDicts(other))
  await other.context().close()
})

test('there are no sentences for it, and none are asked for', async ({ page }) => {
  await writeDicts(page, { dicts: [dict()], words: words() })
  const requests: string[] = []
  page.on('request', (request) => request.url().includes('/examples/my-') && requests.push(request.url()))
  await choose(page)
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  await page.locator('a[href="/sentences"]').first().click()
  await expect(page.getByText('这本词典还没有例句')).toBeVisible()
  expect(requests).toEqual([])
})
