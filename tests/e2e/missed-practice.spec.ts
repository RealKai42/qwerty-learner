import { readTable } from './backup-helpers'
import { ID, choose, dict, words as ownWords, writeDicts } from './custom-dict-helpers'
import { type Page, expect, openOldReview, readWord, test } from './setup'

/** The words of the only chapter. The first letters differ, so a letter for the wrong word is a mistake. */
const MEANINGS: Record<string, string> = { cancel: '取消', remote: '遥远', salary: '薪水', kettle: '水壶' }
const WORDS = Object.keys(MEANINGS)

type Row = Record<string, unknown> & { word: string; chapter: number }

const addRows = (page: Page, table: 'wordRecords' | 'chapterRecords', rows: Record<string, unknown>[]) =>
  page.evaluate(
    ({ table, rows }) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction(table, 'readwrite')
          rows.forEach((row) => transaction.objectStore(table).add(row))
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
    { table, rows },
  )

const chapters = async (page: Page) => (await readTable<Row>(page, 'chapterRecords')).map(({ chapter }) => chapter)
const readStorage = (page: Page, key: string) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), key)
const secondsOfDay = (daysAgo: number) => Math.floor(Date.now() / 1000) - daysAgo * 86_400

const result = (page: Page) => page.getByRole('region', { name: '练习结果' })
const again = (page: Page, total: number) => result(page).getByRole('button', { name: `再练这 ${total} 个词` })
const anyAgain = (page: Page) => result(page).getByRole('button', { name: /^再练这/ })
const note = (page: Page) => page.getByText('看释义默写。想不起来就按住 Tab 看答案', { exact: true })

/** Gives this dictionary only these words. The first chapter of CET-4 is built in. */
async function giveWords(page: Page, dictId = 'cet6') {
  await page.addInitScript((dictId) => localStorage.setItem('currentDict', JSON.stringify(dictId)), dictId)
  await page
    .context()
    .route(/\/dicts\/(CET6_T|it-words)\.json$/, (route) =>
      route.fulfill({ json: WORDS.map((name) => ({ name, trans: [MEANINGS[name]], usphone: '', ukphone: '' })) }),
    )
}

async function start(page: Page) {
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
}

/** The mistake clears the word a moment later. */
async function typeWrong(page: Page) {
  await page.keyboard.press('9')
  await page.waitForTimeout(100)
  await expect(page.locator('span.font-mono[class*="text-red"]')).toHaveCount(0)
}

async function typeChapter(page: Page, wrong: string[], names = WORDS) {
  for (const word of names) {
    await expect.poll(() => readWord(page)).toBe(word)
    if (wrong.includes(word)) await typeWrong(page)
    await page.keyboard.type(word, { delay: 30 })
  }
  await expect(result(page)).toBeVisible()
}

async function finishChapter(page: Page, wrong: string[]) {
  await giveWords(page)
  await page.goto('/')
  await start(page)
  await typeChapter(page, wrong)
}

/** R does nothing in the first moment, when it can still belong to the last word. */
async function pressAgain(page: Page, total: number) {
  await expect(again(page, total)).toBeVisible()
  await page.waitForTimeout(650)
  await page.keyboard.press('r')
  await expect(result(page)).toBeHidden()
}

/** The word of the meaning on show. The word itself is hidden. */
async function readHiddenWord(page: Page) {
  let word = ''
  await expect
    .poll(async () => {
      const text = await page.locator('span.text-center.font-sans.max-w-4xl').innerText()
      word = WORDS.find((word) => text.includes(MEANINGS[word])) ?? ''
      return word
    })
    .not.toBe('')
  await expect.poll(() => readWord(page)).toBe('_'.repeat(word.length))
  return word
}

/** Types the hidden words until the results are on show. `before` can make a mistake first. */
async function typeHidden(page: Page, total: number, before?: (word: string) => Promise<void>) {
  const typed: string[] = []
  for (let i = 0; i < total; i += 1) {
    if (i > 0) await expect.poll(() => readHiddenWord(page)).not.toBe(typed[i - 1])
    const word = await readHiddenWord(page)
    await before?.(word)
    await page.keyboard.type(word, { delay: 30 })
    typed.push(word)
  }
  await expect(result(page)).toBeVisible()
  return typed.sort()
}

async function peek(page: Page, word: string) {
  await page.keyboard.down('Tab')
  await expect.poll(() => readWord(page)).toBe(word)
  await page.keyboard.up('Tab')
  await expect.poll(() => readWord(page)).toBe('_'.repeat(word.length))
}

test('the missed words come back from memory until all of them are right, and do not count as the chapter', async ({ page }) => {
  await finishChapter(page, ['remote', 'salary', 'kettle'])
  await expect(result(page).getByRole('listitem')).toHaveCount(3)
  await pressAgain(page, 3)
  await expect(note(page)).toBeVisible()

  const typed = await typeHidden(page, 3, async (word) => {
    if (word === 'remote') await typeWrong(page)
    if (word === 'salary') await peek(page, word)
  })
  expect(typed).toEqual(['kettle', 'remote', 'salary'])
  await expect(result(page)).toContainText('对了 1 个，还有 2 个')
  await expect(result(page).getByRole('heading')).toContainText('第 1 章，再练一遍')
  await expect(result(page).getByRole('listitem').filter({ hasText: 'remote' })).toContainText('错 1 次')
  await expect(result(page).getByRole('listitem').filter({ hasText: 'salary' })).toContainText('看过答案')
  await expect(result(page).getByRole('listitem')).toHaveCount(2)
  // The chapter is what is repeated, dictated or shared, and it is not on show.
  await expect(result(page).getByRole('button', { name: /重复本章|默写本章|分享|导出/ })).toHaveCount(0)

  await pressAgain(page, 2)
  expect(await typeHidden(page, 2)).toEqual(['remote', 'salary'])
  await expect(result(page)).toContainText('这 2 个词都默写对了')
  await expect(anyAgain(page)).toHaveCount(0)

  await expect.poll(() => chapters(page)).toEqual([0, -2, -2])
  const records = await readTable<Row>(page, 'wordRecords')
  expect(records.slice(0, 4).map(({ word, chapter, wrongCount }) => [word, chapter, wrongCount])).toEqual([
    ['cancel', 0, 0],
    ['remote', 0, 1],
    ['salary', 0, 1],
    ['kettle', 0, 1],
  ])
  const extra = records.slice(4)
  expect(extra).toHaveLength(5)
  expect(extra.every(({ chapter, dict, dictation }) => chapter === -2 && dict === 'cet6' && dictation === 'hideAll')).toBe(true)
  const toResult = ({ word, wrongCount, isPeeked }: Row) => `${word} ${wrongCount}${isPeeked ? ' peeked' : ''}`
  expect(extra.slice(0, 3).map(toResult).sort()).toEqual(['kettle 0', 'remote 1', 'salary 0 peeked'])
  expect(extra.slice(3).map(toResult).sort()).toEqual(['remote 0', 'salary 0'])
  const [, first, second] = await readTable<Row>(page, 'chapterRecords')
  expect(first).toMatchObject({ dict: 'cet6', wordNumber: 3, wordCount: 3, wrongCount: 1 })
  expect(second).toMatchObject({ dict: 'cet6', wordNumber: 2, wordCount: 2, wrongCount: 0 })
  expect(new Set([...(first.wordRecordIds as number[]), ...(second.wordRecordIds as number[])])).toEqual(new Set(extra.map(({ id }) => id)))

  // The dictation was only for these words.
  expect((await readStorage(page, 'wordDictationConfig')).isOpen).toBe(false)
  await page.keyboard.press('Enter')
  await expect(page.locator('header').getByRole('button', { name: '第 2 章' })).toBeVisible()
})

test('without a missed word there is no such practice, and R does nothing', async ({ page }) => {
  await finishChapter(page, [])
  await expect(result(page)).toContainText('全对了')
  await expect(anyAgain(page)).toHaveCount(0)
  await page.waitForTimeout(650)
  await page.keyboard.press('r')
  await page.waitForTimeout(300)
  await expect(result(page)).toBeVisible()
  // Enter still goes to the next chapter, also with missed words.
  await page.keyboard.press('Escape')
  await start(page)
  await typeChapter(page, ['kettle'])
  await expect(again(page, 1)).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.locator('header').getByRole('button', { name: '第 2 章' })).toBeVisible()
})

for (const [kind, dictId] of [
  ['the keys', 'cet6'],
  // The browser puts the repeats of a held key into a text area.
  ['a text area', 'coder'],
]) {
  test(`with ${kind}, an R right after the last letter is not a choice, and a held one is not typed`, async ({ page }) => {
    await giveWords(page, dictId)
    await page.goto('/')
    await start(page)
    // A slow computer needs a moment to get the results ready. For the page, the key comes as soon as they are there.
    await page.evaluate(() => {
      const { createElement } = document
      document.createElement = (...args: Parameters<typeof createElement>) => {
        const element = createElement.apply(document, args)
        if (args[0] !== 'section') return element
        document.createElement = createElement
        const start = performance.now()
        while (performance.now() - start < 700);
        return element
      }
      const press = () => {
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', code: 'KeyR', bubbles: true, cancelable: true }))
        document.body.dispatchEvent(new KeyboardEvent('keyup', { key: 'r', code: 'KeyR', bubbles: true }))
        document.body.dataset.hasPressed = 'true'
      }
      const observer = new MutationObserver(() => {
        if (!document.querySelector('section[aria-label="练习结果"]')) return
        observer.disconnect()
        const { now } = performance
        const time = performance.now()
        performance.now = () => time
        window.setTimeout(() => {
          press()
          performance.now = now
        }, 50)
      })
      observer.observe(document.body, { childList: true, subtree: true })
    })
    await typeChapter(page, ['kettle'])
    await expect(page.locator('body')).toHaveAttribute('data-has-pressed', 'true')
    await page.waitForTimeout(700)
    await expect(result(page)).toBeVisible()
    await page.keyboard.down('r')
    await expect(result(page)).toBeHidden()
    expect(await readHiddenWord(page)).toBe('kettle')
    for (let i = 0; i < 5; i += 1) await page.keyboard.down('r')
    await page.keyboard.up('r')
    await page.waitForTimeout(450)
    await page.keyboard.type('kettle', { delay: 30 })
    await expect(result(page)).toContainText('这 1 个词都默写对了')
    expect((await readTable<Row>(page, 'wordRecords')).at(-1)).toMatchObject({ word: 'kettle', wrongCount: 0 })
  })
}

test('a word that was looked up in a dictation is missed too, and one that was skipped is not', async ({ page }) => {
  await giveWords(page)
  await page.addInitScript(() =>
    localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen: true, type: 'hideAll', openBy: 'user' })),
  )
  await page.goto('/')
  await start(page)
  await page.keyboard.type(await readHiddenWord(page), { delay: 30 })
  await expect.poll(() => readHiddenWord(page)).toBe('remote')
  await peek(page, 'remote')
  await page.keyboard.type('remote', { delay: 30 })
  await expect.poll(() => readHiddenWord(page)).toBe('salary')
  await page.keyboard.press('Control+Shift+ArrowRight')
  await expect.poll(() => readHiddenWord(page)).toBe('kettle')
  await page.keyboard.type('kettle', { delay: 30 })
  await expect(result(page)).toContainText('没有打错，有 1 个看过答案')
  await expect(result(page).getByRole('listitem')).toHaveCount(1)
  await pressAgain(page, 1)
  expect(await typeHidden(page, 1)).toEqual(['remote'])
  // The dictation that the user had turned on is still on.
  expect((await readStorage(page, 'wordDictationConfig')).isOpen).toBe(true)
})

test('a word that is skipped stays to be practiced, and one that became known does not', async ({ page }) => {
  await finishChapter(page, ['remote', 'salary', 'kettle'])
  await pressAgain(page, 3)
  const skipped = await readHiddenWord(page)
  await page.keyboard.press('Control+Shift+ArrowRight')
  await expect.poll(() => readHiddenWord(page)).not.toBe(skipped)
  const known = await readHiddenWord(page)
  await page.keyboard.press('Control+k')
  await expect.poll(() => readHiddenWord(page)).not.toBe(known)
  const last = await readHiddenWord(page)
  await page.keyboard.type(last, { delay: 30 })

  await expect(result(page)).toContainText('对了 1 个，还有 1 个')
  await expect(result(page).getByRole('listitem')).toHaveCount(1)
  await expect(result(page).getByRole('listitem').filter({ hasText: skipped })).toContainText('跳过了')
  await pressAgain(page, 1)
  expect(await typeHidden(page, 1)).toEqual([skipped])
  await expect(result(page)).toContainText('这 1 个词都默写对了')

  // The whole chapter is without the known word, as after any other practice.
  await page.keyboard.press('Escape')
  await start(page)
  await typeChapter(
    page,
    [],
    WORDS.filter((word) => word !== known),
  )
  await expect.poll(() => chapters(page)).toEqual([0, -2, -2, 0])
})

test('Esc and the choice of the same chapter lead back to the whole chapter', async ({ page }) => {
  await finishChapter(page, ['kettle'])
  await pressAgain(page, 1)
  await typeHidden(page, 1)
  await page.keyboard.press('Escape')
  await expect(result(page)).toBeHidden()
  // It is not hidden, and the words are in their order.
  await start(page)
  await typeChapter(page, ['remote', 'salary'])

  await pressAgain(page, 2)
  await page.keyboard.type(await readHiddenWord(page), { delay: 30 })
  await chooseSameChapter(page)
  await typeChapter(page, [])
  await expect.poll(() => chapters(page)).toEqual([0, -2, 0, 0])
})

test('starting over repeats only the missed words, and can be taken back', async ({ page }) => {
  await finishChapter(page, ['remote', 'salary', 'kettle'])
  await pressAgain(page, 3)
  const first = await readHiddenWord(page)
  await page.keyboard.type(first, { delay: 30 })
  await expect.poll(() => readHiddenWord(page)).not.toBe(first)
  const second = await readHiddenWord(page)
  await page.getByRole('button', { name: '暂停' }).hover()
  await page.getByRole('button', { name: '重新开始' }).click()
  await page.getByRole('button', { name: '撤销' }).click()
  await start(page)
  await expect.poll(() => readHiddenWord(page)).toBe(second)
  await page.getByRole('button', { name: '暂停' }).hover()
  await page.getByRole('button', { name: '重新开始' }).click()
  await page.mouse.move(10, 400)
  await expect(page.getByRole('button', { name: '撤销' })).toBeVisible()
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('Control+Shift+ArrowRight')
  await expect(result(page).getByRole('listitem')).toHaveCount(3)
  await page.keyboard.press('Escape')
  // The undo of a practice that is over would bring back only its words.
  await expect(page.getByText('按任意键开始')).toBeVisible()
  // Not a matter of waiting, because it goes away after a while.
  expect(await page.getByRole('button', { name: '撤销' }).count()).toBe(0)
  await start(page)
  await typeChapter(page, [])
})

async function chooseSameChapter(page: Page) {
  await page.locator('header').getByRole('button', { name: '第 1 章' }).click()
  await page.getByRole('option', { name: '第 1 章', exact: true }).click()
  await expect(page.getByRole('listbox')).toHaveCount(0)
}

async function restart(page: Page) {
  await page.getByRole('button', { name: '暂停' }).hover()
  await page.getByRole('button', { name: '重新开始' }).click()
  await page.mouse.move(10, 400)
}

test('back in the whole chapter, starting over the missed words cannot be taken back', async ({ page }) => {
  await finishChapter(page, ['remote', 'salary', 'kettle'])
  await pressAgain(page, 3)
  const first = await readHiddenWord(page)
  await page.keyboard.type(first, { delay: 30 })
  await expect.poll(() => readHiddenWord(page)).not.toBe(first)
  await restart(page)
  await expect(page.getByRole('button', { name: '撤销' })).toBeVisible()
  await chooseSameChapter(page)
  expect(await page.getByRole('button', { name: '撤销' }).count()).toBe(0)
  await typeChapter(page, [])
  await expect.poll(() => chapters(page)).toEqual([0, 0])
  expect((await readTable<Row>(page, 'chapterRecords'))[1]).toMatchObject({ wordNumber: 4, correctWordIndexes: [0, 1, 2, 3] })
})

const toMistakes = (rows: Row[]) => rows.map(({ word, chapter, wrongCount }) => [word, chapter, wrongCount])

test('the word on show starts over when the next practice begins with it', async ({ page }) => {
  await finishChapter(page, ['cancel'])
  await pressAgain(page, 1)
  await expect.poll(() => readHiddenWord(page)).toBe('cancel')
  await typeWrong(page)
  await page.keyboard.type('can', { delay: 30 })
  await restart(page)
  // The same word, and nothing of it is typed.
  await typeWrong(page)
  await page.keyboard.type('can', { delay: 30 })
  await chooseSameChapter(page)
  await typeChapter(page, [])
  await expect
    .poll(async () => toMistakes((await readTable<Row>(page, 'wordRecords')).slice(4)))
    .toEqual([['cancel', -2, 1], ['cancel', -2, 1], ...WORDS.map((word) => [word, 0, 0])])
  const [, second] = await readTable<Row>(page, 'chapterRecords')
  expect(second).toMatchObject({ chapter: 0, wrongCount: 0, correctWordIndexes: [0, 1, 2, 3] })
  await expect.poll(async () => (await readTable<Row>(page, 'chapterRecords'))[1].wordRecordIds).toHaveLength(4)

  // So it is in the chapter alone.
  await page.keyboard.press('Escape')
  await start(page)
  await typeWrong(page)
  await page.keyboard.type('can', { delay: 30 })
  await restart(page)
  await typeChapter(page, [])
  await expect
    .poll(async () => toMistakes((await readTable<Row>(page, 'wordRecords')).slice(10)))
    .toEqual([['cancel', 0, 1], ...WORDS.map((word) => [word, 0, 0])])
})

for (const way of ['a refresh', 'another page']) {
  test(`${way} in the middle leaves the finished chapter, which starts over as a whole, and loses no mistake`, async ({ page }) => {
    await finishChapter(page, ['remote', 'salary', 'kettle'])
    expect(await readStorage(page, 'chapterProgress')).toBeNull()
    await pressAgain(page, 3)
    const first = await readHiddenWord(page)
    await page.keyboard.type(first, { delay: 30 })
    await expect.poll(() => readHiddenWord(page)).not.toBe(first)
    const second = await readHiddenWord(page)
    await typeWrong(page)
    expect(await readStorage(page, 'chapterProgress')).toBeNull()

    if (way === 'a refresh') {
      await page.reload()
    } else {
      await page.getByRole('link', { name: '查看错题本' }).click()
      await expect(page.getByRole('heading', { name: '错题本' })).toBeVisible()
      await page.getByRole('button', { name: '返回练习' }).click()
    }
    await page.locator('header').getByRole('button', { name: '第 2 章' }).click()
    await page.getByRole('option', { name: '第 1 章', exact: true }).click()
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await expect.poll(() => readWord(page)).toBe('cancel')
    await expect(page.getByText('按任意键开始')).toBeVisible()
    const extra = (await readTable<Row>(page, 'wordRecords')).slice(4)
    expect(extra.map(({ word, chapter, wrongCount }) => [word, chapter, wrongCount])).toEqual([
      [first, -2, 0],
      [second, -2, 1],
    ])

    // What comes now is the chapter again.
    await start(page)
    await typeChapter(page, [])
    await expect.poll(() => chapters(page)).toEqual([0, 0])
    expect((await readTable<Row>(page, 'wordRecords')).slice(6).every(({ chapter }) => chapter === 0)).toBe(true)
  })
}

test('the gallery still leads to the next chapter, and counts the chapter once', async ({ page }) => {
  await finishChapter(page, ['kettle'])
  await pressAgain(page, 1)
  await typeHidden(page, 1)
  await expect.poll(() => chapters(page)).toEqual([0, -2])
  await page.goto('/gallery')
  await page.getByRole('button', { name: /^CET-6 六级/ }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: /^第 1 章/ })).toContainText('1 次')
  await expect(dialog.getByRole('button', { name: /^继续练习 第 2 章/ })).toBeVisible()
})

test('the daily review brings a missed word back the next day, also when it was right in the extra practice', async ({ page }) => {
  await giveWords(page)
  await page.addInitScript(() => localStorage.setItem('hasSeenReviewIntro', 'true'))
  // This visit creates the database.
  await page.goto('/error-book')
  await expect(page.getByText('还没有错词')).toBeVisible()
  // All of them were right yesterday, so without a mistake today they come back in two days.
  const record = { dict: 'cet6', chapter: 0, timing: [100], mistakes: {}, wrongCount: 0, timeStamp: secondsOfDay(1) }
  await addRows(
    page,
    'wordRecords',
    WORDS.map((word) => ({ ...record, word })),
  )
  await page.goto('/')
  await start(page)
  await typeChapter(page, ['kettle'])
  await pressAgain(page, 1)
  await typeHidden(page, 1)
  await expect.poll(async () => (await readTable<Row>(page, 'wordRecords')).length).toBe(9)

  await page.goto('/error-book')
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await expect(page.getByRole('listitem')).toContainText(/kettle.*错 1 次/s)
  // A day goes by.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('wordRecords', 'readwrite')
          const request = transaction.objectStore('wordRecords').openCursor()
          request.onsuccess = () => {
            const cursor = request.result
            if (!cursor) return
            cursor.update({ ...cursor.value, timeStamp: cursor.value.timeStamp - 86_400 })
            cursor.continue()
          }
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
  )
  await openOldReview(page, [{ name: 'kettle', trans: [MEANINGS.kettle], dict: 'cet6' }])
  await expect.poll(() => readHiddenWord(page)).toBe('kettle')
  // A review is for the words of the day, and has no such practice.
  await start(page)
  await typeWrong(page)
  await page.keyboard.type('kettle', { delay: 30 })
  await expect(result(page)).toBeVisible()
  await expect(anyAgain(page)).toHaveCount(0)
})

test('it is not a chapter for the invitation to donate, and does not bring one', async ({ page }) => {
  await giveWords(page)
  await page.goto('/error-book')
  await expect(page.getByText('还没有错词')).toBeVisible()
  const record = { dict: 'cet4', timeStamp: 1700000000, time: 60, correctCount: 100, wrongCount: 2, wordCount: 20, correctWordIndexes: [] }
  await addRows(
    page,
    'chapterRecords',
    [0, 1, 2, 3].map((chapter) => ({ ...record, chapter, wordNumber: 20 })),
  )
  await page.goto('/')
  await start(page)
  await typeChapter(page, ['remote', 'kettle'])
  // This is the fifth chapter. The invitation would come a moment later, and the user goes on before.
  await pressAgain(page, 2)
  await typeHidden(page, 2, () => typeWrong(page))
  await pressAgain(page, 2)
  await typeHidden(page, 2)
  await expect.poll(async () => (await chapters(page)).length).toBe(7)
  await page.waitForTimeout(4000)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await start(page)
  await typeChapter(page, ['remote', 'kettle'])
  await expect(page.getByRole('heading', { name: /^练完 6 章/ })).toBeVisible()
})

test('the same chapter in another tab does not end it, and keeps its place', async ({ page, context }) => {
  await finishChapter(page, ['remote', 'salary', 'kettle'])
  const tab = await context.newPage()
  await tab.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
  await tab.goto('/')
  await start(tab)

  await page.bringToFront()
  await pressAgain(page, 3)
  const first = await readHiddenWord(page)
  await page.keyboard.type(first, { delay: 30 })
  await expect.poll(() => readHiddenWord(page)).not.toBe(first)
  const second = await readHiddenWord(page)

  await tab.bringToFront()
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(page.getByText('按任意键继续')).toBeVisible()
  await expect.poll(() => readWord(tab)).toBe('cancel')
  await tab.keyboard.press('Enter')
  if (await tab.getByText(/按任意键/).isVisible()) await tab.keyboard.press('Enter')
  await tab.keyboard.type('cancel', { delay: 30 })
  await expect.poll(() => readWord(tab)).toBe('remote')
  await tab.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(tab.getByText('按任意键继续')).toBeVisible()
  // The place is saved with the next word, and once more when the record of the last one is in the database.
  await expect.poll(async () => (await readStorage(tab, 'chapterProgress'))?.stats.wordRecordIds).toHaveLength(1)
  const place = await readStorage(tab, 'chapterProgress')
  expect(place).toMatchObject({ dictId: 'cet6', chapter: 0, index: 1 })

  await page.bringToFront()
  expect(await readHiddenWord(page)).toBe(second)
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  // Longer than the practice in the other tab.
  await page.waitForTimeout(3000)
  await page.keyboard.type(second, { delay: 30 })
  await expect.poll(() => readHiddenWord(page)).not.toBe(second)
  await page.keyboard.type(await readHiddenWord(page), { delay: 30 })
  await expect(result(page)).toContainText('这 3 个词都默写对了')
  // With its time too, which is not the one of the practice here.
  expect(await readStorage(page, 'chapterProgress')).toEqual(place)
  await tab.bringToFront()
  await tab.reload()
  await expect.poll(() => readWord(tab)).toBe('remote')
})

test('in a dictionary of the user, a change of the words keeps the way back to the chapter', async ({ page }) => {
  await writeDicts(page, { dicts: [dict()], words: ownWords() })
  await choose(page)
  await start(page)
  await typeChapter(page, ['biopsy'], ['edema', 'biopsy', 'suture'])
  await pressAgain(page, 1)
  await expect.poll(() => readWord(page)).toBe('______')
  await page.keyboard.type('biopsy', { delay: 30 })
  await expect(result(page)).toContainText('这 1 个词都默写对了')
  await expect.poll(() => chapters(page)).toEqual([0, -2])
  expect((await readTable<Row>(page, 'wordRecords')).map(({ dict }) => dict)).toEqual([ID, ID, ID, ID])

  // Another tab adds a word to the chapter while the results are on show.
  const tab = await page.context().newPage()
  await tab.goto('/')
  await writeDicts(tab, {
    dicts: [dict({ updatedAt: 2000 })],
    words: [{ ...ownWords()[0], id: `${ID}:z`, name: 'lesion', trans: ['释义 lesion'], order: 9, updatedAt: 2000 }],
  })
  await page.bringToFront()
  // This tab hears of it a moment later. The results stay on show.
  await page.waitForTimeout(1000)
  await expect(result(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await start(page)
  await expect.poll(() => readWord(page)).toBe('edema')
  await page.keyboard.type('edema', { delay: 30 })
  await expect.poll(() => readWord(page)).toBe('biopsy')
})

test('the word book has it too, and its records belong to the dictionary of the word', async ({ page }) => {
  await giveWords(page)
  await page.goto('/')
  await start(page)
  await page.keyboard.press('Control+b')
  await expect(page.getByRole('button', { name: '移出生词本' })).toBeVisible()
  await page.keyboard.type('cancel', { delay: 30 })
  await expect.poll(() => readWord(page)).toBe('remote')
  await page.getByRole('link', { name: '查看生词本' }).click()
  await page.getByRole('button', { name: '开始练习' }).click()
  await start(page)
  await typeChapter(page, ['cancel'], ['cancel'])
  await pressAgain(page, 1)
  await typeHidden(page, 1)
  await expect(result(page)).toContainText('这 1 个词都默写对了')
  await expect
    .poll(async () => (await readTable<Row>(page, 'chapterRecords')).map(({ dict, chapter }) => [dict, chapter]))
    .toEqual([
      ['word-book', 0],
      ['word-book', -2],
    ])
  expect((await readTable<Row>(page, 'wordRecords')).map(({ dict, chapter }) => [dict, chapter])).toEqual([
    ['cet6', 0],
    ['cet6', -1],
    ['cet6', -2],
  ])
  await page.keyboard.press('Enter')
  await page.waitForURL('**/word-book')
})
