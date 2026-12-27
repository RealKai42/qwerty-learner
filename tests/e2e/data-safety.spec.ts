import { merge, openData, readTable, rowsOf, saveBackup } from './backup-helpers'
import { type Page, expect, readWord, test, typeMistake } from './setup'

type Row = Record<string, unknown>

const DAY = 86_400
const daysAgo = (days: number) => Math.floor(Date.now() / 1000) - days * DAY

/** Adds records to the database, like another tab does. */
const insertRecords = (page: Page, records: Row[]) =>
  page.evaluate(
    (records) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('wordRecords', 'readwrite')
          records.forEach((record) => transaction.objectStore('wordRecords').add(record))
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
    records,
  )

/** Adds records to the database, which the page has created before, and opens the page again. */
async function addRecords(page: Page, records: Row[]) {
  await expect.poll(() => readWord(page)).not.toBe('')
  await expect.poll(async () => (await page.evaluate(() => indexedDB.databases())).map(({ name }) => name)).toContain('RecordDB')
  await insertRecords(page, records)
  await page.reload()
}

const toRecord = (word: string, days: number, wrongCount = 0): Row => ({
  word,
  dict: 'cet4',
  chapter: 0,
  timeStamp: daysAgo(days),
  timing: Array(word.length - 1).fill(100),
  wrongCount,
  mistakes: wrongCount ? { 0: ['z'] } : {},
})

async function start(page: Page, word: string) {
  await expect.poll(() => readWord(page)).toBe(word)
  await page.keyboard.press('Enter')
}

async function typeWord(page: Page, word: string) {
  await expect.poll(() => readWord(page)).toBe(word)
  await page.keyboard.type(word, { delay: 40 })
}

const mistype = (page: Page) => typeMistake(page, 'z')

/** A tab loses the focus when the user goes to another one. Playwright keeps it. */
const leave = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('blur')))

const reviewButton = (page: Page) => page.getByRole('button', { name: /^今日复习/ })

test('deleting a word from the error book keeps its attempts without a mistake', async ({ page }) => {
  await page.goto('/')
  await addRecords(page, [toRecord('govern', 9, 1), toRecord('govern', 7), toRecord('govern', 5), toRecord('salary', 5, 1)])
  await page.goto('/error-book')
  await page.getByRole('button', { name: '删除 govern 的错误记录' }).click()
  await expect(page.getByText('已删除「govern」的错误记录')).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveCount(1)
  const read = async () => (await readTable(page, 'wordRecords')).map(({ id, word, wrongCount }) => [id, word, wrongCount])
  expect(await read()).toEqual([
    [2, 'govern', 0],
    [3, 'govern', 0],
    [4, 'salary', 1],
  ])

  await page.getByRole('button', { name: '撤销' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(2)
  expect(await read()).toContainEqual([1, 'govern', 1])
})

test('undo keeps the records that another tab merged after the deletion', async ({ page }) => {
  await page.goto('/')
  const [first, second, last] = [toRecord('govern', 9, 1), toRecord('govern', 8, 2), toRecord('salary', 5, 1)]
  await addRecords(page, [first, second, last])
  await page.goto('/error-book')
  await page.getByRole('button', { name: '删除 govern 的错误记录' }).click()
  await expect(page.getByText('已删除「govern」的错误记录')).toBeVisible()
  // A copy of the first record from before it was moved out of the daily review. It gives way to the original. Another word takes
  // the id of the second one.
  await insertRecords(page, [
    { ...first, id: 0.5, dict: 'daily-review', chapter: -1 },
    { ...toRecord('kettle', 8), id: 2 },
  ])

  await page.getByRole('button', { name: '撤销' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(2)
  expect((await readTable(page, 'wordRecords')).map(({ id, word, wrongCount }) => [id, word, wrongCount])).toEqual([
    [1, 'govern', 1],
    [2, 'kettle', 0],
    [2.5, 'govern', 2],
    [3, 'salary', 1],
  ])
})

test('a mistake before the daily review belongs to its dictionary', async ({ page }) => {
  await page.goto('/')
  await addRecords(page, [toRecord('salary', 3)])
  await start(page, 'cancel')
  await mistype(page)
  await reviewButton(page).click()
  // The review hides its word.
  await expect.poll(() => readWord(page)).toBe('______')
  await expect.poll(async () => (await readTable(page, 'wordRecords')).length).toBe(2)
  expect((await readTable(page, 'wordRecords'))[1]).toMatchObject({ word: 'cancel', dict: 'cet4', chapter: 0, wrongCount: 1 })
})

test('mistakes that were filed under the daily review go back to their dictionary', async ({ page }) => {
  await page.goto('/')
  await addRecords(page, [
    toRecord('salary', 3),
    { ...toRecord('diagnose', 1, 2), dict: 'daily-review' },
    { ...toRecord('notinthedictionary', 1, 1), dict: 'daily-review' },
  ])
  const read = async () => (await readTable(page, 'wordRecords')).map(({ word, dict, chapter }) => [word, dict, chapter])
  await expect.poll(async () => (await read())[1]).toEqual(['diagnose', 'cet4', 100])
  // Its dictionary is not known, so it stays.
  expect((await read())[2]).toEqual(['notinthedictionary', 'daily-review', 0])
})

test('a mistake is kept when the page is refreshed or closed in the middle of the word', async ({ page, context }) => {
  await page.goto('/')
  await start(page, 'cancel')
  await mistype(page)
  await mistype(page)
  await page.reload()
  await start(page, 'cancel')
  await typeWord(page, 'cancel')
  await typeWord(page, 'explosive')
  const read = async (from: Page) => (await readTable(from, 'wordRecords')).map(({ word, wrongCount }) => [word, wrongCount])
  await expect
    .poll(() => read(page))
    .toEqual([
      ['cancel', 2],
      ['cancel', 0],
      ['explosive', 0],
    ])

  await expect.poll(() => readWord(page)).toBe('numerous')
  await mistype(page)
  await page.close({ runBeforeUnload: true })
  const next = await context.newPage()
  await next.goto('/error-book')
  await expect(next.getByRole('listitem')).toHaveCount(2)
  expect((await read(next)).slice(3)).toEqual([['numerous', 1]])
})

test('a mistake that a closing page keeps late is saved by the page that is open already', async ({ page, context }) => {
  await page.goto('/')
  await addRecords(page, [toRecord('salary', 3, 1)])
  await expect.poll(() => readWord(page)).not.toBe('')
  const { origin } = new URL(page.url())
  const book = await context.newPage()
  await book.goto('/error-book')
  await expect(book.getByRole('listitem')).toHaveCount(1)
  await page.goto(`${origin}/robots.txt`)
  await page.evaluate((record) => localStorage.setItem('interruptedWords', JSON.stringify([record])), toRecord('cancel', 1, 1))
  await expect(book.getByRole('listitem')).toHaveCount(2)
  expect((await readTable(book, 'wordRecords')).map(({ word }) => word)).toEqual(['salary', 'cancel'])
  expect(await book.evaluate(() => localStorage.getItem('interruptedWords'))).toBeNull()
})

test('tabs that cannot save a kept mistake keep it once and do not hand it to each other for ever', async ({ page, context }) => {
  await context.addInitScript(() => {
    const { add } = IDBObjectStore.prototype
    IDBObjectStore.prototype.add = function (...args) {
      if (localStorage.getItem('isDiskFull')) throw new DOMException('full', 'QuotaExceededError')
      return add.apply(this, args)
    }
    const { setItem } = Storage.prototype
    Storage.prototype.setItem = function (key, value) {
      if (key === 'interruptedWords') sessionStorage.setItem('writes', `${Number(sessionStorage.getItem('writes')) + 1}`)
      setItem.call(this, key, value)
    }
  })
  await page.goto('/')
  await expect.poll(() => readWord(page)).not.toBe('')
  const { origin } = new URL(page.url())
  await page.evaluate(() => localStorage.setItem('isDiskFull', '1'))
  const books = await Promise.all([1, 2, 3, 4].map(() => context.newPage()))
  await Promise.all(books.map((book) => book.goto('/error-book')))
  for (const book of books) await expect(book.getByText('还没有错词')).toBeVisible()

  const closing = await context.newPage()
  await closing.goto(`${origin}/robots.txt`)
  const record = toRecord('cancel', 1, 1)
  await closing.evaluate((record) => localStorage.setItem('interruptedWords', JSON.stringify([record])), record)
  await closing.waitForTimeout(1000)
  for (const tab of [page, ...books]) {
    expect(Number(await tab.evaluate(() => sessionStorage.getItem('writes')))).toBeLessThanOrEqual(2)
  }
  const readKept = () => closing.evaluate(() => JSON.parse(localStorage.getItem('interruptedWords') ?? '[]'))
  expect(await readKept()).toEqual([record])

  // Copies are saved once, too.
  await closing.evaluate((record) => {
    localStorage.setItem('interruptedWords', JSON.stringify([record, record]))
    localStorage.removeItem('isDiskFull')
  }, record)
  await books[0].reload()
  await expect(books[0].getByRole('listitem')).toHaveCount(1)
  expect((await readTable(books[0], 'wordRecords')).map(({ word }) => word)).toEqual(['cancel'])
  expect(await readKept()).toEqual([])
})

test('a mistake is saved at once, in the record that the word gets at its end', async ({ page, context }) => {
  // Some browsers close the last page without saving what it writes at that moment.
  await context.addInitScript(() => window.addEventListener('pagehide', (event) => event.stopImmediatePropagation(), { capture: true }))
  const read = async (from: Page) => (await readTable(from, 'wordRecords')).map(({ id, word, wrongCount }) => [id, word, wrongCount])
  await page.goto('/')
  await start(page, 'cancel')
  await page.keyboard.press('z')
  await expect.poll(() => read(page)).toEqual([[1, 'cancel', 1]])
  await page.waitForTimeout(500)
  await mistype(page)
  await expect.poll(() => read(page)).toEqual([[1, 'cancel', 2]])
  await typeWord(page, 'cancel')
  await typeWord(page, 'explosive')
  await expect.poll(() => readWord(page)).toBe('numerous')
  await mistype(page)
  await page.close()

  const next = await context.newPage()
  await next.goto('/error-book')
  await expect(next.getByRole('listitem')).toHaveCount(2)
  expect(await read(next)).toEqual([
    [1, 'cancel', 2],
    [2, 'explosive', 0],
    [3, 'numerous', 1],
  ])
  expect((await readTable(next, 'wordRecords'))[0]).toMatchObject({ mistakes: { 0: ['z', 'z'] }, timing: { length: 5 } })
})

test('a backup from the middle of a word brings nothing new after its end', async ({ page, context }) => {
  await page.goto('/')
  await start(page, 'cancel')
  await mistype(page)
  const other = await context.newPage()
  await other.goto('/')
  await expect.poll(() => readWord(other)).toBe('cancel')
  await openData(other)
  const backup = await saveBackup(other)
  expect(rowsOf(backup, 'wordRecords')).toMatchObject([{ word: 'cancel', wrongCount: 1 }])
  await page.bringToFront()
  await mistype(page)
  await typeWord(page, 'cancel')
  await expect.poll(async () => (await readTable(page, 'wordRecords'))[0]?.timing).toHaveLength(5)
  await openData(page)
  await merge(page, backup)
  expect(await readTable(page, 'wordRecords')).toMatchObject([{ id: 1, word: 'cancel', wrongCount: 2 }])
})

test('undo in the error book does not add a word again that went on after the deletion', async ({ page, context }) => {
  await page.goto('/')
  await start(page, 'cancel')
  await mistype(page)
  const book = await context.newPage()
  await book.goto('/error-book')
  await book.getByRole('button', { name: '删除 cancel 的错误记录' }).click()
  await expect.poll(() => readTable(book, 'wordRecords')).toEqual([])
  await page.bringToFront()
  await mistype(page)
  await typeWord(page, 'cancel')
  await expect.poll(async () => (await readTable(page, 'wordRecords'))[0]?.timing).toHaveLength(5)
  await book.bringToFront()
  await book.getByRole('button', { name: '撤销' }).click()
  await expect(book.getByRole('listitem')).toHaveCount(1)
  const records = await readTable(book, 'wordRecords')
  expect(records).toMatchObject([{ id: 1, word: 'cancel', wrongCount: 2, timing: { length: 5 } }])
})

test('a mistake that the database did not take in time changes the record of the word', async ({ page }) => {
  await page.goto('/')
  await start(page, 'cancel')
  await mistype(page)
  await expect.poll(() => readTable(page, 'wordRecords')).toHaveLength(1)
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
  await mistype(page)
  await page.reload()
  await expect.poll(() => readWord(page)).toBe('cancel')
  await expect.poll(() => readTable(page, 'wordRecords')).toMatchObject([{ id: 1, word: 'cancel', wrongCount: 2 }])
  expect(await page.evaluate(() => localStorage.getItem('interruptedWords'))).toBeNull()
})

test('a word that goes on after the page comes back is recorded once', async ({ page, context }) => {
  await page.goto('/')
  // The database is full, so that the mistake is only kept while the page is hidden.
  await page.evaluate(() => {
    const { put } = IDBObjectStore.prototype
    IDBObjectStore.prototype.put = function (...args) {
      if (!document.title.startsWith('free')) throw new DOMException('full', 'QuotaExceededError')
      return put.apply(this, args)
    }
  })
  await start(page, 'cancel')
  const book = await context.newPage()
  await book.goto('/error-book')
  await expect(book.getByText('还没有错词')).toBeVisible()
  await page.bringToFront()
  await mistype(page)
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })))
  await expect(book.getByRole('listitem')).toHaveCount(1)
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
  await expect.poll(() => readTable(page, 'wordRecords')).toEqual([])
  await page.evaluate(() => (document.title = 'free'))
  await typeWord(page, 'cancel')
  await expect
    .poll(async () => (await readTable(page, 'wordRecords')).map(({ word, wrongCount }) => [word, wrongCount]))
    .toEqual([['cancel', 1]])
})

test('tabs that open at the same time save a kept mistake once', async ({ page, context }) => {
  await page.goto('/')
  await addRecords(page, [toRecord('salary', 3)])
  const { origin } = new URL(page.url())
  const record = toRecord('cancel', 1, 1)
  // A page of the site that does not open the database.
  await page.goto(`${origin}/robots.txt`)
  await page.evaluate((record) => localStorage.setItem('interruptedWords', JSON.stringify([record])), record)
  const tabs = await Promise.all([1, 2, 3, 4].map(() => context.newPage()))
  await Promise.all(tabs.map((tab) => tab.goto(origin)))
  for (const tab of tabs) await expect.poll(() => readWord(tab)).not.toBe('')
  await tabs[0].waitForTimeout(1000)
  expect((await readTable(tabs[0], 'wordRecords')).map(({ word }) => word)).toEqual(['salary', 'cancel'])
})

test('a chapter is recorded when the next one is opened before the last word is saved', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('currentDict', '"cet6"')
    // A slow disk. The database confirms everything half a second late.
    const property = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, 'oncomplete')
    if (!property?.set) return
    const { set } = property
    Object.defineProperty(IDBTransaction.prototype, 'oncomplete', {
      ...property,
      set(this: IDBTransaction, handler: ((event: Event) => void) | null) {
        set.call(this, handler && ((event: Event) => setTimeout(() => handler.call(this, event), 500)))
      },
    })
  })
  const words = Array.from({ length: 21 }, (_, index) => `word${'abcdefghijklmnopqrstu'[index]}`)
  await page.route('**/dicts/CET6_T.json', (route) => route.fulfill({ json: words.map((name) => ({ name, trans: ['释义'] })) }))
  await page.goto('/')
  await start(page, words[0])
  for (const word of words.slice(0, 20)) await typeWord(page, word)
  await page.keyboard.press('Enter')
  await expect.poll(() => readWord(page)).toBe(words[20])
  await expect
    .poll(async () => (await readTable(page, 'chapterRecords')).map((record) => (record.wordRecordIds as number[]).length))
    .toEqual([20])
  expect((await readTable(page, 'chapterRecords'))[0]).toMatchObject({ dict: 'cet6', chapter: 0, wordCount: 20 })
})

test('a chapter has the word that the database confirms right before its last letter', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('currentDict', '"cet6"')
    // The test decides when the database confirms something.
    const held: (() => void)[] = []
    const control = { isHolding: false, held }
    Object.assign(window, { __control: control })
    const property = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, 'oncomplete')
    if (!property?.set) return
    const { set } = property
    Object.defineProperty(IDBTransaction.prototype, 'oncomplete', {
      ...property,
      set(this: IDBTransaction, handler: ((event: Event) => void) | null) {
        set.call(this, (event: Event) => {
          if (control.isHolding) held.push(() => handler?.call(this, event))
          else handler?.call(this, event)
        })
      },
    })
  })
  type Control = { __control: { isHolding: boolean; held: (() => void)[] } }
  const words = ['worda', 'wordb', 'wordc']
  await page.route('**/dicts/CET6_T.json', (route) => route.fulfill({ json: words.map((name) => ({ name, trans: ['释义'] })) }))
  await page.goto('/')
  await start(page, words[0])
  await typeWord(page, words[0])
  await page.waitForTimeout(300)
  await page.evaluate(() => ((window as unknown as Control).__control.isHolding = true))
  await typeWord(page, words[1])
  await page.keyboard.type('word')
  await expect.poll(() => page.evaluate(() => (window as unknown as Control).__control.held.length)).toBeGreaterThan(0)
  // The confirmation and the last letter come in one task, before the page can render the id.
  await page.evaluate(async () => {
    const { __control: control } = window as unknown as Control
    control.isHolding = false
    control.held.forEach((confirm) => confirm())
    for (let i = 0; i < 100; i++) await Promise.resolve()
    ;(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'c', code: 'KeyC', bubbles: true }))
  })
  await expect(page.getByText('下一章').or(page.getByText('重复本章')).first()).toBeVisible()
  await page.waitForTimeout(500)
  const ids = (await readTable(page, 'wordRecords')).map(({ id }) => id)
  expect(ids).toHaveLength(3)
  expect((await readTable(page, 'chapterRecords')).map(({ wordRecordIds }) => wordRecordIds)).toEqual([ids])
})

test('the practice says when records are not saved', async ({ page }) => {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.add = IDBObjectStore.prototype.put = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
  await page.goto('/')
  await start(page, 'cancel')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await typeWord(page, 'cancel')
  await expect(page.getByRole('alert')).toContainText('1 条练习记录没有保存')
  await typeWord(page, 'explosive')
  await expect(page.getByRole('alert')).toContainText('2 条练习记录没有保存')
  const download = page.waitForEvent('download')
  await page.getByRole('alert').getByRole('button', { name: '存一份' }).click()
  await download
  await page.getByRole('alert').getByRole('button', { name: '关闭' }).click()
  await typeWord(page, 'numerous')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('the practice offers no export when the browser blocks the database', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('denied', 'SecurityError')
    }
  })
  await page.goto('/')
  await start(page, 'cancel')
  await typeWord(page, 'cancel')
  await typeWord(page, 'explosive')
  await expect(page.getByRole('alert')).toContainText('2 条练习记录没有保存')
  await expect(page.getByRole('alert').getByRole('button', { name: '存一份' })).toHaveCount(0)
})

for (const [name, breakStorage] of [
  [
    'blocked',
    () =>
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('denied', 'SecurityError')
        },
      }),
  ],
  [
    'full',
    () => {
      Storage.prototype.setItem = () => {
        throw new DOMException('full', 'QuotaExceededError')
      }
    },
  ],
] as const) {
  test(`the practice works when the local storage is ${name}`, async ({ context }) => {
    // The other tests save settings before the page opens, which is not possible here.
    const page = await context.newPage()
    await page.addInitScript(breakStorage)
    await page.goto('/')
    await expect(page.getByRole('alert')).toContainText('设置和练习位置没有保存')
    await start(page, 'cancel')
    await typeWord(page, 'cancel')
    await typeWord(page, 'explosive')
    await expect.poll(async () => (await readTable(page, 'wordRecords')).length).toBe(2)
  })
}

test('a tab goes on where another tab has stopped in the same chapter', async ({ context }) => {
  const first = await context.newPage()
  await first.goto('/')
  await start(first, 'cancel')
  await typeWord(first, 'cancel')
  await leave(first)

  const second = await context.newPage()
  await second.goto('/')
  await start(second, 'explosive')
  for (const word of ['explosive', 'numerous', 'govern']) await typeWord(second, word)
  await expect.poll(() => readWord(second)).toBe('analyse')
  await leave(second)

  await expect.poll(() => readWord(first)).toBe('analyse')
  await first.evaluate(() => {
    const log: unknown[] = []
    Object.assign(window, { zlog: log })
    const word = () => [...document.querySelectorAll('span.font-mono')].map((s) => s.textContent + (/_wrong_/.test(s.className + s.parentElement?.className) ? '!' : /_correct_/.test(s.className + s.parentElement?.className) ? '+' : '')).join('').slice(0, 30)
    const at = () => Math.round(performance.now())
    window.addEventListener('storage', (e) => e.key === 'chapterProgress' && log.push([at(), 'hears', JSON.parse(e.newValue ?? 'null')?.index]), true)
    for (const type of ['keydown', 'blur', 'focus', 'visibilitychange']) window.addEventListener(type, (e) => log.push([at(), type, (e as KeyboardEvent).key, word()]), true)
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (k: string, v: string) { if (k === 'chapterProgress') log.push([at(), 'writes', JSON.parse(v)?.index]); set.call(this, k, v) }
  })
  await start(first, 'analyse')
  await typeWord(first, 'analyse')
  await expect.poll(() => readWord(first)).toBe('discourage').catch(async (error) => {
    console.log('STUCK', JSON.stringify(await first.evaluate(() => (window as any).zlog)), await first.locator('body').innerText().then((t) => t.slice(0, 200).replace(/\n/g, '|')))
    throw error
  })
  await first.reload()
  await expect.poll(() => readWord(first)).toBe('discourage')
})

test('a tab in the background does not change the chapter that another tab opens', async ({ context }) => {
  const first = await context.newPage()
  await first.goto('/')
  await first.evaluate(() => localStorage.setItem('currentChapter', '100'))
  await first.reload()
  await expect.poll(() => readWord(first)).toBe('tropical')

  const second = await context.newPage()
  await second.goto('/gallery')
  // The two values arrive one after the other. In between, the dictionary has no such chapter.
  await second.evaluate(() => localStorage.setItem('currentDict', '"jsArray"'))
  await first.waitForTimeout(200)
  expect(await second.evaluate(() => localStorage.getItem('currentChapter'))).toBe('100')
  await second.evaluate(() => localStorage.setItem('currentChapter', '1'))
  await first.waitForTimeout(1500)
  expect(await second.evaluate(() => localStorage.getItem('currentChapter'))).toBe('1')
  await expect(first.getByText('第 2 章', { exact: true })).toBeVisible()
})

test('a record from a clock that was ahead does not keep a word out of the review', async ({ page }) => {
  await page.goto('/')
  await addRecords(page, [
    // The first one has no other record to tell its time.
    toRecord('govern', -400),
    toRecord('govern', 3, 1),
    toRecord('salary', 3),
    toRecord('kettle', -400),
  ])
  await expect(reviewButton(page)).toContainText('3')
  await page.goto('/analysis')
  await expect(page.getByRole('heading', { name: '练过 3 个单词' })).toBeVisible()
})
