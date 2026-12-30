import { DAY, readData, wordRecord, writeData } from './backup-helpers'
import { ID, type Row, choose, currentDict, dict, readDicts, readIndex, words, writeDicts } from './custom-dict-helpers'
import { type Page, expect, readWord, test } from './setup'
import { readFileSync } from 'node:fs'
import { read, utils } from 'xlsx'

const field = (page: Page, word: string) => page.getByRole('textbox', { name: `单词 ${word}`, exact: true })
const meaning = (page: Page, word: string) => page.getByRole('textbox', { name: `${word} 的释义`, exact: true })
const NOW = Math.floor(Date.now() / 1000)
/** A mistake of some days ago, which is due today. */
const mistake = (word: string, daysAgo = 3): Row =>
  wordRecord(word, NOW - daysAgo * DAY, { dict: ID, wrongCount: 1, mistakes: { 0: ['x'] } })

async function edit(page: Page) {
  await page.goto(`/own-dict?id=${ID}`)
  await expect(page.getByRole('heading', { name: '医学词汇' })).toBeVisible()
}
const rowOf = async (page: Page, name: string) => (await readDicts(page)).words.find((word) => word.name === name)

test.beforeEach(async ({ page }) => {
  await writeDicts(page, { dicts: [dict()], words: words() })
})

test('is reached from the gallery, and a corrected meaning is practiced', async ({ page }) => {
  await choose(page)
  await page.locator('a[href="/gallery"]').first().click()
  await page.getByRole('radio', { name: '我的词库' }).click()
  await page.getByRole('button', { name: /医学词汇/ }).click()
  await page.getByRole('link', { name: '编辑' }).click()

  await meaning(page, 'edema').fill('水肿')
  // While it is typed, without leaving the field.
  await expect.poll(async () => (await rowOf(page, 'edema'))?.trans).toEqual(['水肿'])
  await page.getByRole('button', { name: '返回练习' }).click()
  // A key from before the word is on show does nothing.
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await expect.poll(() => readWord(page)).toBe('edema')
  await expect(page.getByText('水肿', { exact: true })).toBeVisible()
})

test('a meaning that was typed right before the page is left is saved', async ({ page }) => {
  await edit(page)
  await meaning(page, 'biopsy').fill('活组织检查')
  await page.keyboard.press('Escape')
  await expect(page.getByText(/按任意键/)).toBeVisible()
  await expect.poll(async () => (await rowOf(page, 'biopsy'))?.trans).toEqual(['活组织检查'])
})

test('the statistics show the meaning of a word that was taken out and added again', async ({ page }) => {
  await writeDicts(page, { dicts: [dict()], words: [...words(), { ...words()[0], id: `${ID}:zz`, trans: ['以前的释义'], deleted: true }] })
  await writeData(page, { wordRecords: [mistake('edema')] })
  await page.goto('/analysis')
  await page.getByRole('img', { name: /每个点/ }).hover({ position: { x: 8, y: 8 } })
  await expect(page.getByRole('tooltip')).toContainText('释义 edema')
})

test('a new name is saved and shown everywhere, and an empty one is not taken', async ({ page }) => {
  await edit(page)
  const name = page.getByRole('textbox', { name: '词库名称' })
  await name.fill('临床词汇')
  await name.press('Enter')
  await expect(page.getByRole('heading', { name: '临床词汇' })).toBeVisible()
  await name.fill('  ')
  await name.blur()
  await expect(name).toHaveValue('临床词汇')
  await page.goto('/')
  await choose(page)
  await expect(page.getByRole('link', { name: '临床词汇' })).toBeVisible()
})

test.describe('the spelling of a word', () => {
  test('after a typo is corrected, its mistakes are those of the right word', async ({ page }) => {
    await writeData(page, { wordRecords: [mistake('biopsy')] })
    await edit(page)
    await field(page, 'biopsy').fill('biospy')
    await field(page, 'biopsy').press('Enter')
    await expect(field(page, 'biospy')).toBeVisible()
    expect(await rowOf(page, 'biospy')).toMatchObject({ oldNames: ['biopsy'], trans: ['释义 biopsy'], chapter: 0, order: 1 })
    // The record itself is never rewritten.
    expect((await readData(page)).wordRecords).toMatchObject([{ word: 'biopsy' }])

    await page.goto('/error-book')
    await expect(page.getByText('biospy', { exact: true })).toBeVisible()
    await expect(page.getByText('释义 biopsy')).toBeVisible()
    await page.goto('/')
    await page.getByRole('button', { name: '今日复习 1 词' }).click()
    await expect(page.getByRole('heading', { name: 'biospy', level: 2 })).toBeVisible()
  })

  test('back to the first spelling, nothing is renamed any more', async ({ page }) => {
    await edit(page)
    await field(page, 'biopsy').fill('biospy')
    await field(page, 'biopsy').press('Enter')
    await field(page, 'biospy').fill('biopsy')
    await field(page, 'biospy').press('Enter')
    await expect(field(page, 'biopsy')).toBeVisible()
    await expect.poll(async () => (await readIndex(page))[0].renamed).toEqual({ biospy: 'biopsy' })
  })

  test('another word does not inherit the mistakes of the one it replaces', async ({ page }) => {
    await writeData(page, { wordRecords: [mistake('biopsy')] })
    await edit(page)
    await field(page, 'biopsy').fill('fracture')
    await field(page, 'biopsy').press('Enter')
    await expect(field(page, 'fracture')).toBeVisible()
    expect(await rowOf(page, 'biopsy')).toMatchObject({ deleted: true })
    expect(await rowOf(page, 'fracture')).toMatchObject({ chapter: 0, order: 1 })
    await page.goto('/error-book')
    await expect(page.getByText('biopsy', { exact: true })).toBeVisible()
    await expect(page.getByText('fracture', { exact: true })).toBeHidden()
  })

  test('one that is there already is not saved, and says so', async ({ page }) => {
    await edit(page)
    await field(page, 'biopsy').fill('Suture')
    await expect(page.getByRole('alert')).toContainText('没有保存')
    await field(page, 'biopsy').press('Enter')
    await field(page, 'biopsy').press('Escape')
    await expect(field(page, 'biopsy')).toHaveValue('biopsy')
    expect((await readDicts(page)).words.map(({ name }) => name)).toEqual(['edema', 'biopsy', 'suture', 'sepsis', 'triage'])
  })
})

test.describe('removing words', () => {
  test('can be taken back, and the chapters stay where they are', async ({ page }) => {
    await edit(page)
    await page.getByRole('button', { name: '删除 biopsy' }).click()
    await expect(field(page, 'biopsy')).toHaveCount(0)
    await expect.poll(async () => (await readIndex(page))[0].chapterLengths).toEqual([2, 2])
    await page.getByRole('button', { name: '撤销' }).click()
    await expect(field(page, 'biopsy')).toBeVisible()
    await expect.poll(async () => (await readIndex(page))[0].chapterLengths).toEqual([3, 2])
    expect((await readDicts(page)).words[1]).toMatchObject({ name: 'biopsy', chapter: 0, order: 1 })
  })

  test('a removed word keeps its meaning in the mistakes, and is not reviewed any more', async ({ page }) => {
    await writeData(page, { wordRecords: [mistake('edema'), mistake('biopsy')] })
    await expect(page.getByRole('button', { name: '今日复习 2 词' })).toBeVisible()
    await edit(page)
    await page.getByRole('button', { name: '删除 biopsy' }).click()
    await expect(field(page, 'biopsy')).toHaveCount(0)
    // Without loading the site again.
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: '今日复习 1 词' })).toBeVisible()
    await page.goto('/error-book')
    await expect(page.getByText('释义 biopsy')).toBeVisible()
  })

  test('a chapter without words is skipped, and can not be chosen', async ({ page }) => {
    const rows = words().map((row, index) => ({ ...row, chapter: Math.min(index, 2) }))
    await writeDicts(page, { dicts: [dict({ chapterNames: {} })], words: rows })
    await edit(page)
    await page.getByRole('button', { name: '删除 biopsy' }).click()
    await expect.poll(async () => (await readIndex(page))[0].chapterLengths).toEqual([1, 0, 3])

    await page.goto('/')
    await choose(page)
    await page.keyboard.press('Enter')
    await expect(page.getByText(/按任意键/)).toBeHidden()
    await expect.poll(() => readWord(page)).toBe('edema')
    await page.keyboard.type('edema', { delay: 30 })
    await page.getByRole('button', { name: '下一章' }).click()
    await expect.poll(() => readWord(page)).toBe('suture')
    expect(await page.evaluate(() => localStorage.getItem('currentChapter'))).toBe('2')

    await page.locator('a[href="/gallery"]').first().click()
    await page.getByRole('radio', { name: '我的词库' }).click()
    await page.getByRole('button', { name: /^医学词汇 4 词/ }).click()
    await expect(page.getByRole('button', { name: /没有词了/ })).toBeDisabled()
  })

  test('the last word stays', async ({ page }) => {
    await writeDicts(page, { dicts: [dict()], words: words().map((row, index) => ({ ...row, deleted: index > 0 || undefined })) })
    await edit(page)
    await page.getByRole('button', { name: '删除 edema' }).click()
    await expect(page.getByText('这是最后一个词。')).toBeVisible()
    await expect(field(page, 'edema')).toBeVisible()
  })
})

test('a new word gets its meaning from the site, and one that is there is refused', async ({ page }) => {
  await edit(page)
  const name = page.getByRole('textbox', { name: '新单词' })
  await name.fill('Edema')
  await expect(page.getByRole('button', { name: '添加' })).toBeDisabled()
  await name.fill('hospital')
  await name.press('Enter')
  await expect(meaning(page, 'hospital')).toHaveValue(/医院/)
  await expect(name).toHaveValue('')
  expect(await rowOf(page, 'hospital')).toMatchObject({ dict: ID, chapter: 1 })
  expect((await rowOf(page, 'hospital'))?.usphone).not.toBe('')

  await name.fill('stent')
  await page.getByRole('textbox', { name: /释义，不填/ }).fill('支架')
  await page.getByRole('button', { name: '添加' }).click()
  await expect(meaning(page, 'stent')).toHaveValue('支架')
})

test('the next word can be typed while the site is asked about the one before', async ({ page }) => {
  let answer: () => void = () => undefined
  const isAnswered = new Promise<void>((resolve) => (answer = resolve))
  await page.route('**/word-library/**', async (route) => {
    await isAnswered
    await route.continue()
  })
  await edit(page)
  const name = page.getByRole('textbox', { name: '新单词' })
  await name.fill('hospital')
  await name.press('Enter')
  await page.keyboard.type('patient')
  answer()
  await expect(meaning(page, 'hospital')).toHaveValue(/医院/)
  await expect(name).toHaveValue('patient')
  await name.press('Enter')
  await expect(meaning(page, 'patient')).toHaveValue(/病人/)
  await expect(name).toHaveValue('')
})

test('words can be added one after another while the site is still asked about the first', async ({ page }) => {
  let answer: () => void = () => undefined
  const isAnswered = new Promise<void>((resolve) => (answer = resolve))
  await page.route('**/word-library/h.*', async (route) => {
    await isAnswered
    await route.continue()
  })
  await edit(page)
  const words = page.getByRole('list', { name: '单词' }).getByRole('listitem')
  const before = await words.count()
  const name = page.getByRole('textbox', { name: '新单词' })
  await name.focus()
  for (const word of ['hospital', 'patient', 'doctor']) {
    await page.keyboard.type(word)
    await page.keyboard.press('Enter')
    await expect(name).toHaveValue('')
  }
  // One that is on its way counts as there.
  await page.keyboard.type('patient')
  await expect(page.getByRole('button', { name: '添加' })).toBeDisabled()
  await name.clear()
  answer()
  await expect(words).toHaveCount(before + 3)
  await expect(meaning(page, 'hospital')).toHaveValue(/医院/)
  await expect(meaning(page, 'patient')).toHaveValue(/病人/)
  await expect(meaning(page, 'doctor')).toHaveValue(/医生/)
  const added = await words
    .getByRole('textbox', { name: / 的释义$/ })
    .evaluateAll((fields) => fields.map((field) => field.getAttribute('aria-label')))
  expect(added.slice(-3)).toEqual(['hospital 的释义', 'patient 的释义', 'doctor 的释义'])
})

test('a word that could not be saved is named when the next one is already in the field', async ({ page }) => {
  let answer: () => void = () => undefined
  const isAnswered = new Promise<void>((resolve) => (answer = resolve))
  await page.route('**/word-library/**', async (route) => {
    await isAnswered
    await route.continue()
  })
  await edit(page)
  await page.evaluate(() => {
    IDBObjectStore.prototype.add = () => {
      throw new DOMException('', 'QuotaExceededError')
    }
  })
  const name = page.getByRole('textbox', { name: '新单词' })
  await name.fill('hospital')
  await name.press('Enter')
  await page.keyboard.type('patient')
  answer()
  await expect(page.getByText('「hospital」没能保存，请再加一次。')).toBeVisible()
  await expect(name).toHaveValue('patient')
})

test('a new word that could not be saved is still there to try again', async ({ page }) => {
  await edit(page)
  await page.evaluate(() => {
    const { add } = IDBObjectStore.prototype
    IDBObjectStore.prototype.add = function () {
      IDBObjectStore.prototype.add = add
      throw new DOMException('', 'QuotaExceededError')
    }
  })
  const name = page.getByRole('textbox', { name: '新单词' })
  await name.fill('stent')
  await page.getByRole('textbox', { name: /释义，不填/ }).fill('支架')
  await name.press('Enter')
  await expect(page.getByText('没能保存，请再试一次。')).toBeVisible()
  await expect(name).toHaveValue('stent')
  await expect(page.getByRole('textbox', { name: /释义，不填/ })).toHaveValue('支架')
  await name.press('Enter')
  await expect(meaning(page, 'stent')).toHaveValue('支架')
})

test('the words are searched by their spelling and their meaning', async ({ page }) => {
  await edit(page)
  const search = page.getByRole('searchbox')
  await search.fill('SEP')
  await expect(page.getByRole('list', { name: '单词' }).getByRole('listitem')).toHaveCount(1)
  await search.fill('释义 tri')
  await expect(field(page, 'triage')).toBeVisible()
  await search.fill('nothing')
  await expect(page.getByText('没有找到。')).toBeVisible()
})

test('a deleted dictionary is gone from the practice, and comes back with everything', async ({ page }) => {
  await writeData(page, { wordRecords: [mistake('edema')] })
  await page.evaluate((id) => localStorage.setItem('currentDict', JSON.stringify(id)), ID)
  await page.addInitScript((id) => {
    if (!sessionStorage.getItem('isChosen')) localStorage.setItem('currentDict', JSON.stringify(id))
    sessionStorage.setItem('isChosen', '1')
  }, ID)
  await edit(page)
  await page.getByRole('button', { name: '删除词库' }).click()
  await page.getByRole('button', { name: '不删' }).click()
  await page.getByRole('button', { name: '删除词库' }).click()
  await page.getByRole('button', { name: '删除', exact: true }).click()

  await expect(page).toHaveURL(/\/gallery/)
  expect(await currentDict(page)).toBe('cet4')
  // The gallery opens where the dictionary can be put back.
  await expect(page.getByRole('radio', { name: '我的词库' })).toBeChecked()
  await expect(page.getByText('已删除的词库（1）')).toBeVisible()
  await expect(page.getByRole('button', { name: /^医学词汇/ })).toHaveCount(0)
  // Its mistakes still know their meaning.
  await page.goto('/error-book')
  await expect(page.getByText('释义 edema')).toBeVisible()
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await expect(page.getByRole('button', { name: /^今日复习/ })).toHaveCount(0)

  await page.goto('/gallery')
  await page.getByRole('radio', { name: '我的词库' }).click()
  await page.getByText('已删除的词库（1）').click()
  await page.getByRole('button', { name: '恢复 医学词汇' }).click()
  await expect(page.getByText('已删除的词库（1）')).toHaveCount(0)
  await page.getByRole('button', { name: /医学词汇/ }).click()
  await page.getByRole('link', { name: '编辑' }).click()
  await expect(field(page, 'triage')).toBeVisible()
})

test('the address of a dictionary that is not there says so', async ({ page }) => {
  await page.goto('/own-dict?id=my-000000000000')
  await expect(page.getByText('没有找到这本词库')).toBeVisible()
  await page.goto('/own-dict?id=cet4')
  await expect(page.getByText('没有找到这本词库')).toBeVisible()
})

test('the search of the gallery finds it by its new name', async ({ page }) => {
  await page.goto('/gallery')
  const search = page.getByRole('searchbox').or(page.getByRole('combobox')).first()
  await search.fill('医学词')
  await expect(page.getByRole('button', { name: /^医学词汇/ })).toBeVisible()
})

test('what is exported can be imported again', async ({ page }) => {
  const rows = words()
  rows[0] = { ...rows[0], trans: ['n. 水肿, "浮肿"；积水'], usphone: 'ɪˈdimə' }
  rows[2] = { ...rows[2], usphone: 'sutur' }
  await writeDicts(page, { dicts: [dict()], words: rows })
  await edit(page)
  const save = async (format: RegExp) => {
    await page.getByRole('button', { name: '导出' }).click()
    const download = page.waitForEvent('download')
    await page.getByRole('menuitem', { name: format }).click()
    return download
  }
  const sheet = await save(/Excel/)
  // Chromium says "download" when the system it runs on has no UTF-8.
  expect(sheet.suggestedFilename()).toMatch(/^(医学词汇\.xlsx|download)$/)
  const book = read(readFileSync(await sheet.path()))
  const table = utils.sheet_to_json<string[]>(book.Sheets[book.SheetNames[0]], { header: 1 })
  expect(table.slice(0, 2)).toEqual([
    ['单词', '音标', '释义'],
    ['edema', '/ɪˈdimə/', 'n. 水肿, "浮肿"；积水'],
  ])

  const files = { '再来.csv': await (await save(/CSV/)).path(), '又来.xlsx': await sheet.path() }
  for (const [file, path] of Object.entries(files)) {
    await page.goto('/import-dict')
    await page.locator('input[type="file"]').setInputFiles({ name: file, mimeType: '', buffer: readFileSync(path) })
    await page.getByRole('button', { name: '下一步' }).click()
    await expect(page.getByRole('button', { name: /^保存 5 个词/ })).toBeVisible()
    await page.getByRole('button', { name: /^保存 5 个词/ }).click()
    await expect(page.getByText('按任意键开始')).toBeVisible()
    const { dicts, words: saved } = await readDicts(page)
    const copy = dicts.find(({ name }) => name === file.split('.')[0])
    expect(saved.filter((word) => word.dict === copy?.id).map(({ name, trans, usphone }) => [name, trans, usphone])).toEqual([
      ['edema', ['n. 水肿, "浮肿"；积水'], 'ɪˈdimə'],
      ['biopsy', ['释义 biopsy'], expect.any(String)],
      // Said with letters that every word has.
      ['suture', ['释义 suture'], 'sutur'],
      ['sepsis', ['释义 sepsis'], expect.any(String)],
      ['triage', ['释义 triage'], expect.any(String)],
    ])
  }
})

test('a second tab follows what the first one changes', async ({ page, context }) => {
  await choose(page)
  const other = await context.newPage()
  await other.goto(`/own-dict?id=${ID}`)
  await meaning(other, 'edema').fill('水肿')
  await meaning(other, 'edema').blur()
  await other.getByRole('button', { name: '删除 biopsy' }).click()
  await expect.poll(async () => (await readIndex(other))[0].chapterLengths).toEqual([2, 2])

  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await expect.poll(() => readWord(page)).toBe('edema')
  await expect(page.getByText('水肿', { exact: true })).toBeVisible()
  // This tab hears of the missing word a moment later, and a chapter with other words starts over.
  await expect(page.getByTitle('suture', { exact: true })).toBeVisible()
  await page.keyboard.type('edema', { delay: 30 })
  await expect.poll(() => readWord(page)).toBe('suture')

  // Both tabs show the editor, and neither writes over the other.
  await page.goto(`/own-dict?id=${ID}`)
  await meaning(page, 'suture').fill('缝合')
  await meaning(other, 'sepsis').fill('脓毒症')
  await expect(meaning(other, 'suture')).toHaveValue('缝合')
  await expect(meaning(page, 'sepsis')).toHaveValue('脓毒症')
})

test('its words can be known, and are then skipped, and typed in dictation', async ({ page }) => {
  await writeData(page, {
    knownWords: [
      {
        name: 'edema',
        notation: '',
        trans: ['释义'],
        usphone: '',
        ukphone: '',
        language: 'en',
        languageCategory: 'en',
        dict: ID,
        addedAt: 1,
      },
    ],
  })
  await page.addInitScript(() =>
    localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen: true, type: 'hideAll', openBy: 'user' })),
  )
  await choose(page)
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await expect.poll(() => readWord(page)).toBe('_'.repeat('biopsy'.length))
  await page.keyboard.type('biopsy', { delay: 40 })
  await expect.poll(async () => (await readData(page)).wordRecords.map(({ word, dict }) => [word, dict])).toEqual([['biopsy', ID]])
})

test('a change to another chapter in a second tab does not restart the word that is being typed', async ({ page, context }) => {
  await choose(page, 1)
  const other = await context.newPage()
  await other.goto(`/own-dict?id=${ID}`)
  await expect(field(other, 'edema')).toBeVisible()

  await page.bringToFront()
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await expect.poll(() => readWord(page)).toBe('sepsis')
  await page.keyboard.type('sep', { delay: 40 })
  // Only the events, so that the window of the practice keeps the focus.
  await other.getByRole('button', { name: '删除 biopsy' }).dispatchEvent('click')
  await expect.poll(async () => (await readIndex(page))[0].chapterLengths).toEqual([2, 2])
  await page.waitForTimeout(500)
  await page.keyboard.type('sis', { delay: 40 })
  await expect.poll(() => readWord(page)).toBe('triage')
  await expect.poll(async () => (await readData(page)).wordRecords).toMatchObject([{ word: 'sepsis', wrongCount: 0, chapter: 1 }])
})

test('the new spelling is saved before the site answers what it knows about the word', async ({ page }) => {
  let answer: () => void = () => undefined
  const isAnswered = new Promise<void>((resolve) => (answer = resolve))
  await page.route('**/word-library/**', async (route) => {
    await isAnswered
    await route.continue()
  })
  await edit(page)
  await field(page, 'edema').fill('hospital')
  await field(page, 'edema').press('Enter')
  await expect.poll(async () => (await rowOf(page, 'hospital'))?.chapter).toBe(0)
  expect(await rowOf(page, 'edema')).toMatchObject({ deleted: true })
  answer()
  await expect.poll(async () => (await rowOf(page, 'hospital'))?.usphone).toBeTruthy()
})

test('two words that both exist are no typo of each other, however alike they are', async ({ page }) => {
  const rows = words()
  rows[1] = { ...rows[1], name: 'affect', trans: ['v. 影响'] }
  await writeDicts(page, { dicts: [dict()], words: rows })
  await writeData(page, { wordRecords: [mistake('affect')] })
  await edit(page)
  await field(page, 'affect').fill('effect')
  await field(page, 'affect').press('Enter')
  await expect.poll(async () => (await readIndex(page))[0].removed).toEqual(['affect'])
  expect((await readIndex(page))[0].renamed).toBeUndefined()
  expect(await rowOf(page, 'effect')).toMatchObject({ id: rows[1].id, chapter: 0, order: 1 })
  await page.goto('/error-book')
  await expect(page.getByText('affect', { exact: true })).toBeVisible()
  await expect(page.getByText('v. 影响')).toBeVisible()
  await expect(page.getByText('effect', { exact: true })).toBeHidden()
})

test('a word that is also practiced in a dictionary of the site is still reviewed after it is removed here', async ({ page }) => {
  const own = words()
  own[0] = { ...own[0], name: 'cancel' }
  await writeDicts(page, { dicts: [dict()], words: own })
  await writeData(page, {
    wordRecords: [wordRecord('cancel', NOW - 4 * DAY, { wrongCount: 1, mistakes: { 0: ['x'] } }), mistake('cancel'), mistake('biopsy')],
  })
  await expect(page.getByRole('button', { name: '今日复习 2 词' })).toBeVisible()
  await edit(page)
  await page.getByRole('button', { name: '删除 cancel' }).click()
  await expect(field(page, 'cancel')).toHaveCount(0)
  await page.getByRole('button', { name: '返回练习' }).click()
  await expect(page.getByRole('button', { name: '今日复习 2 词' })).toBeVisible()

  // Without the whole dictionary, the one of the site is left, with the meaning from there.
  await edit(page)
  await page.getByRole('button', { name: '删除词库' }).click()
  await page.getByRole('button', { name: '删除', exact: true }).click()
  await expect(page).toHaveURL(/\/gallery/)
  await page.getByRole('button', { name: '返回练习' }).click()
  await page.getByRole('button', { name: '今日复习 1 词' }).click()
  await expect(page.getByRole('heading', { name: 'cancel', level: 2 })).toBeVisible()
  await page.keyboard.press(' ')
  await expect(page.getByText(/取消/).first()).toBeVisible()
})

test('another word that looks alike is told apart in the first write, so that closing the page can not come in between', async ({
  page,
}) => {
  const rows = words()
  rows[1] = { ...rows[1], name: 'bank' }
  await writeDicts(page, { dicts: [dict()], words: rows })
  await edit(page)
  // The names of the word in every write to the database.
  await page.evaluate(() => {
    const written: unknown[] = []
    Object.assign(window, { written })
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof put>) {
      if (this.name === 'words') written.push([args[0].name, !!args[0].replacedAt])
      return put.apply(this, args)
    }
  })
  await field(page, 'bank').fill('tank')
  // The files with the letters b and t are there before the user has finished.
  await page.waitForLoadState('networkidle')
  await field(page, 'bank').press('Enter')
  await expect(field(page, 'tank')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { written: unknown[] }).written[0])).toEqual(['tank', true])
  expect(await rowOf(page, 'bank')).toMatchObject({ deleted: true })
})

test('a meaning that is corrected in a second tab changes on the word that is being typed, and the results stay', async ({
  page,
  context,
}) => {
  await choose(page)
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await page.keyboard.type('edema', { delay: 40 })
  await expect.poll(() => readWord(page)).toBe('biopsy')
  const other = await context.newPage()
  await edit(other)
  await meaning(other, 'biopsy').fill('活检')
  await meaning(other, 'biopsy').blur()
  await page.bringToFront()
  await expect(page.getByText('活检', { exact: true })).toBeVisible()
  await expect.poll(() => readWord(page)).toBe('biopsy')
  if (await page.getByText(/按任意键/).isVisible()) await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  for (const name of ['biopsy', 'suture']) {
    await expect.poll(() => readWord(page)).toBe(name)
    await page.keyboard.type(name, { delay: 40 })
  }
  const next = page.getByRole('button', { name: '下一章' })
  await expect(next).toBeVisible()
  await meaning(other, 'suture').fill('缝合')
  await meaning(other, 'suture').blur()
  await expect.poll(async () => (await rowOf(page, 'suture'))?.trans).toEqual(['缝合'])
  await page.waitForTimeout(500)
  await expect(next).toBeVisible()
})

test('in a narrow window a long name ends in an ellipsis', async ({ page }) => {
  const name = '医学英语核心词汇与常见缩写第三版'.repeat(3).slice(0, 40)
  await page.setViewportSize({ width: 640, height: 700 })
  await writeDicts(page, { dicts: [dict({ name })], words: [] })
  await page.goto(`/own-dict?id=${ID}`)
  const title = page.getByRole('heading', { name })
  await expect(title).toBeVisible()
  await expect(title).toHaveCSS('text-overflow', 'ellipsis')
  const box = await title.boundingBox()
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(640)
  await expect(page.getByRole('button', { name: '返回练习' })).toBeInViewport()
})
