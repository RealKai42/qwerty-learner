import { addData, readTable, wordRecord } from './backup-helpers'
import { PHONE_OPTIONS, emulatePhone, phoneResults, setBefore, touchKeys, typePhoneWord, waitForResults } from './phone-helpers'
import { type Page, closeNewDialog, expect, test, typeMistake } from './setup'
import type { Locator } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { read, utils } from 'xlsx'

const BOY = { name: 'otokonoko', trans: ['男孩'], notation: '男(おとこ)の子(こ)' }
const FLOWER = { name: 'hana', trans: ['花'], notation: '花(はな)' }
const NOSE = { name: 'hana', trans: ['鼻子'], notation: '鼻(はな)' }
const DICTATION = { wordDictationConfig: { isOpen: true, type: 'hideAll', openBy: 'user' } }
/** The tables of kana have no meanings. */
const KANA = { name: 'aiueo', trans: [], notation: 'あいうえお' }
const BOOK = { name: 'hon', trans: ['书'], notation: '本(ほん)' }
const CAT = { name: 'neko', trans: ['猫'], notation: '猫(ねこ)' }
const TAPE = { name: 'teepu', trans: ['磁带'], notation: 'テープ' }

async function openJapanese(page: Page, words: object[], storage: Record<string, unknown> = {}) {
  await page.route('**/dicts/JapVocabList.N5_zh.json', (route) => route.fulfill({ json: words }))
  await setBefore(page, storage)
  // The fixture sets CET-4 on every load.
  await page.addInitScript(() => localStorage.setItem('currentDict', '"japanese002-zh"'))
  await page.goto('/')
}

const mistakes = (words: { name: string }[]) => ({
  wordRecords: words.map(({ name }, index) =>
    wordRecord(name, Math.floor(Date.now() / 1000) - 60, { dict: 'japanese002-zh', wrongCount: 9 - index }),
  ),
})

/** The text without the readings over it. */
const readBase = (page: Page, testId: string) =>
  page.getByTestId(testId).evaluate((element) => {
    const copy = element.cloneNode(true) as HTMLElement
    copy.querySelectorAll('rt, rp').forEach((reading) => reading.remove())
    return copy.textContent
  })

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)

  const openPhone = async (page: Page, words: object[], storage: Record<string, unknown> = {}) => {
    await emulatePhone(page)
    await openJapanese(page, words, { hasStartedOnPhone: true, hasPeekedOnPhone: true, ...storage })
  }
  const notation = (page: Page) => page.getByTestId('phone-notation')
  const neighbour = (page: Page, name: string) => page.getByRole('button', { name }).locator('[lang=ja]')

  test('a Japanese word is over its romaji, and the next one and the results are in Japanese too', async ({ page }) => {
    await openPhone(page, [BOY, TAPE])
    await expect(notation(page)).toBeVisible()
    await expect(notation(page)).toHaveAttribute('lang', 'ja')
    expect(await readBase(page, 'phone-notation')).toBe('男の子')
    await expect(notation(page).locator('rt').filter({ hasText: 'おとこ' })).toBeVisible()
    await expect(neighbour(page, '下一个词')).toHaveText('テープ')

    await touchKeys(page, 'x')
    await page.waitForTimeout(400)
    await typePhoneWord(page, 'otokonoko')
    await expect(notation(page)).toHaveText('テープ')
    await expect(neighbour(page, '上一个词')).toHaveText('男の子')
    await typePhoneWord(page, 'teepu')
    await waitForResults(page)
    const row = phoneResults(page).getByRole('listitem')
    await expect(row.locator('ruby')).toContainText('男')
    await expect(row).toContainText('otokonoko')
  })

  test('the Japanese word would give the answer away to a user who listens', async ({ page }) => {
    await openPhone(page, [TAPE, BOY], { isListening: true })
    await expect(page.getByTestId('phone-word')).toBeVisible()
    await expect(notation(page)).toBeHidden()
    await expect(neighbour(page, '下一个词')).toHaveText('___')
  })

  test('the kana stay hidden in dictation until the word is looked up or typed, and nothing moves', async ({ page }) => {
    await openPhone(page, [BOY, TAPE], DICTATION)
    const letters = page.getByTestId('phone-word')
    await expect(page.getByText('男孩', { exact: true })).toBeVisible()
    await expect(notation(page)).toBeHidden()
    const getPlace = () => letters.evaluate((element) => element.getBoundingClientRect().top)
    const top = await getPlace()

    await letters.dispatchEvent('pointerdown')
    await expect(notation(page)).toBeVisible()
    await expect(letters).toHaveText('otokonoko')
    await letters.dispatchEvent('pointerup')
    await expect(notation(page)).toBeHidden()

    await touchKeys(page, 'otokonoko')
    await expect(notation(page)).toBeVisible()
    await expect(notation(page)).toContainText('男')
    expect(await getPlace()).toBeCloseTo(top, 0)
    // It goes on by itself, and the next word is hidden again.
    await expect(letters).toHaveText('_____')
    await expect(notation(page)).toBeHidden()
  })

  test('who types on after a word does not wait, and no letter is lost', async ({ page }) => {
    await openPhone(page, [FLOWER, TAPE], { ...DICTATION, loopWordConfig: { times: 2 } })
    await expect(page.getByTestId('phone-word')).toHaveText('____')
    for (const word of ['hana', 'hana', 'teepu', 'teepu']) await touchKeys(page, word)
    await waitForResults(page)
    await expect.poll(() => readTable(page, 'wordRecords')).toHaveLength(4)
    expect(
      (await readTable<{ word: string; wrongCount: number }>(page, 'wordRecords')).map(({ word, wrongCount }) => [word, wrongCount]),
    ).toEqual([
      ['hana', 0],
      ['hana', 0],
      ['teepu', 0],
      ['teepu', 0],
    ])
  })

  test('the n of the next word is not taken for the second one of ん', async ({ page }) => {
    await openPhone(page, [BOOK, CAT], DICTATION)
    await expect(page.getByTestId('phone-word')).toHaveText('___')
    await touchKeys(page, 'honneko')
    await expect
      .poll(() => readTable(page, 'wordRecords'))
      .toMatchObject([
        { word: 'hon', wrongCount: 0 },
        { word: 'neko', wrongCount: 0 },
      ])
  })

  test('kana without a meaning are what a dictation asks for, and stay hidden from a user who listens', async ({ page }) => {
    await openPhone(page, [KANA, BOY], DICTATION)
    await expect(notation(page)).toBeVisible()
    await expect(page.getByTestId('phone-word')).toHaveText('_____')
    await page.getByRole('button', { name: '听写', exact: true }).click()
    await expect(notation(page)).toBeHidden()
  })

  test('a user who listens gets the meaning after a mistake, and the kana with the answer', async ({ page }) => {
    await openPhone(page, [BOY, TAPE], { isListening: true })
    await expect(page.getByTestId('phone-word')).toBeVisible()
    // The first touch only starts the sound.
    await touchKeys(page, 'x')
    for (const isShown of [false, false, true]) {
      await touchKeys(page, 'x')
      await expect(page.getByText('男孩', { exact: true })).toBeVisible()
      // A key right after a mistake is not another one.
      await page.waitForTimeout(900)
      await expect(notation(page)).toBeVisible({ visible: isShown })
    }
  })

  test('an English word has no line over it', async ({ page }) => {
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true })
    await page.goto('/')
    await expect(page.getByTestId('phone-word')).toBeVisible()
    await expect(notation(page)).toHaveCount(0)
  })

  test('on its side, the letters stay in their place, and a long word is in one line with them', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 })
    const long = {
      name: 'izatonaruto/izatonareba/izatonattara',
      trans: ['一旦'],
      notation: 'いざとなると/いざとなれば/いざとなったら',
    }
    await openPhone(page, [TAPE, BOY, long])
    const letters = page.getByTestId('phone-word')
    const getTop = () => letters.evaluate((element) => element.getBoundingClientRect().top)
    await expect(letters).toBeVisible()
    const top = await getTop()
    await typePhoneWord(page, 'teepu')
    await expect(notation(page).locator('rt').filter({ hasText: 'おとこ' })).toBeVisible()
    expect(Math.abs((await getTop()) - top)).toBeLessThan(0.5)
    await typePhoneWord(page, 'otokonoko')
    const meaning = page.locator('div').getByText('一旦', { exact: true }).and(page.locator('div'))
    await expect(meaning).toBeVisible()
    expect(await meaning.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1)
    const { left } = await notation(page).evaluate((element) => element.getBoundingClientRect().toJSON())
    const right = await letters
      .locator('[data-index]')
      .last()
      .evaluate((element) => element.getBoundingClientRect().right)
    expect(left).toBeGreaterThanOrEqual(0)
    expect(right).toBeLessThanOrEqual(568)
  })

  test('on its side, the place of the word is beside the line of a user who hides the number of letters', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 })
    await openPhone(page, [TAPE], { ...DICTATION, isLetterCountShown: false })
    const getBox = (part: Locator) => part.evaluate((element) => element.getBoundingClientRect().toJSON())
    await expect(notation(page)).toBeHidden()
    const word = await getBox(notation(page))
    const line = await getBox(page.getByTestId('phone-word'))
    expect(line.left - word.right).toBeGreaterThanOrEqual(0)
    expect(line.left - word.right).toBeLessThan(60)
    expect(Math.abs((word.left + line.right) / 2 - 422)).toBeLessThan(30)
  })

  test('on its side, a long phrase beside its own writing is not cut off', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 })
    const phrase = { name: 'xozxengxezgye mxumkxendxek byerxengxez', trans: ['给自己机会'], notation: 'өзіңізге мүмкіндік беріңіз' }
    await openPhone(page, [phrase])
    const letters = page.getByTestId('phone-word').locator('[data-index]')
    await expect(letters.first()).toBeVisible()
    const edges = await letters.evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().toJSON()))
    expect(Math.min(...edges.map(({ left }) => left))).toBeGreaterThanOrEqual(0)
    expect(Math.max(...edges.map(({ right }) => right))).toBeLessThanOrEqual(568)
    const meaning = page.locator('div').getByText('给自己机会', { exact: true }).and(page.locator('div'))
    expect(await meaning.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1)
  })

  for (const [name, viewport] of [
    ['upright', { width: 320, height: 460 }],
    ['on its side', { width: 667, height: 320 }],
  ] as const) {
    test(`nothing about the word is cut off on a small phone ${name}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      const long = { name: 'nikoshitakotohanai', trans: ['最好是'], notation: 'に越(こ)したことはない' }
      await openPhone(page, [BOY, long])
      for (const meaning of ['男孩', '最好是']) {
        const text = page.getByTestId('phone-practice').locator('div').getByText(meaning, { exact: true }).and(page.locator('div'))
        await expect(text).toBeVisible()
        const getEdges = (part: Locator) =>
          part.evaluate((element) => {
            const { left, right, top, bottom } = element.getBoundingClientRect()
            return { left, right, top, bottom, hidden: element.scrollHeight - element.clientHeight }
          })
        for (const part of [notation(page), page.getByTestId('phone-word'), text]) {
          const { left, right } = await getEdges(part)
          expect(left).toBeGreaterThanOrEqual(0)
          expect(right).toBeLessThanOrEqual(viewport.width)
        }
        const { hidden, bottom } = await getEdges(text)
        expect(hidden).toBeLessThanOrEqual(1)
        expect(bottom).toBeLessThanOrEqual((await getEdges(page.getByRole('button', { name: '默写' }))).top + 1)
        if (meaning === '男孩') await touchKeys(page, 'otokonoko')
      }
    })
  }
})

test('on a computer, the kana stay hidden in dictation until the word is looked up or typed', async ({ page }) => {
  await openJapanese(page, [BOY, TAPE], DICTATION)
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  const boy = page.locator('ruby').filter({ hasText: '男' })
  await expect(page.getByText('男孩', { exact: true })).toBeVisible()
  await expect(boy).toBeHidden()

  await page.keyboard.down('Tab')
  await expect(boy).toBeVisible()
  await page.keyboard.up('Tab')
  await expect(boy).toBeHidden()

  await page.keyboard.type('otokonoko', { delay: 20 })
  await expect(boy).toBeVisible()
  // Space goes on before the time is over.
  await page.keyboard.press('Space')
  const tape = page.locator('ruby').filter({ hasText: 'テープ' })
  await expect(tape).toBeAttached()
  await expect(tape).toBeHidden()
})

test('on a computer, who types on after a word does not wait, and no letter is lost', async ({ page }) => {
  await openJapanese(page, [BOOK, FLOWER, TAPE], { ...DICTATION, loopWordConfig: { times: 2 } })
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  // The second n of ん still belongs to the word before.
  for (const word of ['honn', 'honn', 'hana', 'hana', 'teepu', 'teepu']) await page.keyboard.type(word, { delay: 40 })
  await expect(page.getByRole('region', { name: '练习结果' })).toBeVisible()
  await expect.poll(() => readTable(page, 'wordRecords')).toHaveLength(6)
  expect(
    (await readTable<{ word: string; wrongCount: number }>(page, 'wordRecords')).map(({ word, wrongCount }) => [word, wrongCount]),
  ).toEqual(['hon', 'hon', 'hana', 'hana', 'teepu', 'teepu'].map((word) => [word, 0]))
})

test('on a computer, the n of the next word is not taken for the second one of ん', async ({ page }) => {
  await openJapanese(page, [BOOK, CAT], DICTATION)
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  await page.keyboard.type('honneko', { delay: 60 })
  await expect
    .poll(() => readTable(page, 'wordRecords'))
    .toMatchObject([
      { word: 'hon', wrongCount: 0 },
      { word: 'neko', wrongCount: 0 },
    ])
})

test('on a computer, kana without a meaning are what a dictation asks for', async ({ page }) => {
  await openJapanese(page, [KANA, BOY], DICTATION)
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.keyboard.press('Enter')
  const kana = page.locator('ruby').filter({ hasText: 'あいうえお' })
  await expect(kana).toBeVisible()
  await page.getByRole('button', { name: /^听写/ }).click()
  await expect(kana).toBeHidden()
})

test('the results show a missed Japanese word as it is written', async ({ page }) => {
  await openJapanese(page, [BOY])
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  await typeMistake(page, 'x')
  await page.keyboard.type('otokonoko', { delay: 60 })
  const card = page.getByRole('button', { name: /男の子|otokonoko/ })
  await expect(card.locator('ruby')).toContainText('男')
  await expect(card.locator('[lang=ja]')).toBeVisible()
})

test('the error book shows Japanese words as they are written, and all that share the romaji', async ({ page }) => {
  await openJapanese(page, [BOY, FLOWER, NOSE])
  await addData(page, mistakes([BOY, FLOWER]))
  await page.goto('/error-book')
  const rows = page.getByRole('listitem')
  await expect(rows.nth(0).locator('ruby')).toContainText('男')
  await expect(rows.nth(0)).toContainText('otokonoko')
  // The record does not say which of the two it was.
  await expect(rows.nth(1).locator('ruby')).toContainText('花')
  await expect(rows.nth(1).locator('ruby')).toContainText('鼻')
  await expect(rows.nth(1)).toContainText('花；鼻子')

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出' }).click()
  await page.getByRole('menuitem', { name: /Excel|xlsx/i }).click()
  const book = read(readFileSync(await (await download).path()))
  const [first] = utils.sheet_to_json<Record<string, string>>(book.Sheets[book.SheetNames[0]])
  expect(first).toMatchObject({ 单词: 'otokonoko', 注音: BOY.notation })

  await page.getByRole('button', { name: '查看 男の子 的详细记录' }).click()
  await expect(page.getByRole('dialog').locator('ruby')).toContainText('男')
  await closeNewDialog(page)

  // Both of them are practiced.
  await page.getByRole('button', { name: '开始练习' }).click()
  await expect(page.getByText('按任意键开始')).toBeVisible()
  const saved = await page.evaluate(() => localStorage.getItem('wordBookPractice'))
  expect(JSON.parse(saved ?? '').words.map(({ notation }: { notation: string }) => notation)).toEqual(
    [BOY, FLOWER, NOSE].map((word) => word.notation),
  )
})

test('the statistics show missed Japanese words as they are written, apart from English ones', async ({ page }) => {
  const ten = { name: 'ten', trans: ['点'], notation: '点(てん)' }
  await openJapanese(page, [BOY, ten])
  const { wordRecords } = mistakes([BOY, ten])
  await addData(page, { wordRecords: [...wordRecords, { ...wordRecords[1], dict: 'cet4', wrongCount: 1 }] })
  await page.goto('/analysis')
  const day = page.getByRole('status').filter({ hasText: '打错过' }).getByRole('listitem')
  await expect(day).toHaveText(['男の子', '点', 'ten'])
  await expect(day.first()).toHaveAttribute('lang', 'ja')
  await day.nth(1).hover()
  await expect(page.getByRole('tooltip')).toContainText('点')
  await expect(page.getByRole('tooltip')).toContainText('错过')
  const chip = page.getByRole('listitem').filter({ hasText: '男の子' }).last()
  await chip.hover()
  await expect(page.getByRole('tooltip')).toContainText('otokonoko')
  await expect(page.getByRole('tooltip')).toContainText('男孩')
})
