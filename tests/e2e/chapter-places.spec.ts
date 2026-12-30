import { closeData, merge, openData, openDevice, saveBackup, undoButton } from './backup-helpers'
import { type Page, expect, readWord, test } from './setup'
import { expectClear } from './toast-helpers'

const readStorage = (page: Page, key: string) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), key)

async function setStorage(page: Page, values: Record<string, unknown>) {
  await page.addInitScript((entries) => {
    Object.entries(entries).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value)))
  }, values)
}

/** The fixture sets the first chapter on every load. Keep the one on show. */
async function reload(page: Page) {
  await setStorage(page, { currentChapter: await readStorage(page, 'currentChapter') })
  await page.reload()
}

async function start(page: Page) {
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
}

async function typeWords(page: Page, count: number) {
  for (let i = 0; i < count; i += 1) {
    const word = await readWord(page)
    await page.keyboard.type(word, { delay: 50 })
    await expect.poll(() => readWord(page)).not.toBe(word)
  }
  return readWord(page)
}

async function chooseChapter(page: Page, number: number) {
  // On a slow machine, a click while the list still fades out can close it again.
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await page
    .locator('header')
    .getByRole('button', { name: /^第 \d+ 章$/ })
    .click()
  await page.getByRole('option', { name: `第 ${number} 章`, exact: true }).click()
  await expect(page.locator('header').getByRole('button', { name: `第 ${number} 章` })).toBeVisible()
  // A key within the first 30 ms after the click still belongs to the list. No person is that fast, but a test is.
  await expect(page.getByRole('listbox')).toHaveCount(0)
}

const toast = (page: Page) => page.getByText(/^从第 \d+ 个词继续$/)

const readRecords = (page: Page, table: string) =>
  page.evaluate(
    (table) =>
      new Promise<{ id: number; word: string; chapter: number; wordRecordIds: number[]; time: number; wrongCount: number }[]>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const rows = open.result.transaction(table).objectStore(table).getAll()
          rows.onsuccess = () => {
            open.result.close()
            resolve(rows.result)
          }
        }
      }),
    table,
  )

test('each chapter goes on where it was left, with its counts, and its records are saved once', async ({ page }) => {
  await page.goto('/')
  await start(page)
  await page.keyboard.type('z')
  await page.waitForTimeout(400)
  const first = await typeWords(page, 3)
  // The time on the word that is not finished counts too.
  await page.waitForTimeout(1500)
  await chooseChapter(page, 2)
  await expect.poll(() => readWord(page)).not.toBe(first)
  await expect(toast(page)).toBeHidden()
  const places = await readStorage(page, 'chapterPlaces')
  const progress = places?.['cet4/0']?.progress ?? (await readStorage(page, 'chapterProgress'))
  expect(progress).toMatchObject({ chapter: 0, index: 3 })
  const second = await typeWords(page, 2)

  await chooseChapter(page, 1)
  await expect.poll(() => readWord(page)).toBe(first)
  await expect(page.getByText('从第 4 个词继续')).toBeVisible()
  const { stats } = await readStorage(page, 'chapterProgress')
  expect(stats).toMatchObject({ wrongCount: 1 })
  expect(stats.time).toBeGreaterThanOrEqual(progress.stats.time)
  // The message takes no key.
  await typeWords(page, 1)

  await chooseChapter(page, 2)
  await expect.poll(() => readWord(page)).toBe(second)
  await chooseChapter(page, 1)

  // The rest of the chapter.
  for (let i = 4; i < 20; i += 1) {
    const word = await readWord(page)
    await page.keyboard.type(word, { delay: 40 })
    if (i < 19) await expect.poll(() => readWord(page)).not.toBe(word)
  }
  await expect(page.getByText('下一章').first()).toBeVisible()
  await expect.poll(async () => (await readRecords(page, 'chapterRecords')).length).toBe(1)
  const words = (await readRecords(page, 'wordRecords')).filter(({ chapter }) => chapter === 0)
  expect(words).toHaveLength(20)
  expect(words.reduce((sum, { wrongCount }) => sum + wrongCount, 0)).toBe(1)
  const [record] = await readRecords(page, 'chapterRecords')
  expect([...record.wordRecordIds].sort((a, b) => a - b)).toEqual(words.map(({ id }) => id).sort((a, b) => a - b))
  expect(record.time).toBeGreaterThan(stats.time)

  // The next chapter goes on too, by the same rule. The finished one starts over.
  await page.keyboard.press('Enter')
  await expect.poll(() => readWord(page)).toBe(second)
  await expect(page.getByText('从第 3 个词继续')).toBeVisible()
  await chooseChapter(page, 1)
  await expect.poll(() => readWord(page)).toBe('cancel')
})

test('a practice that goes on in another chapter is never shown as paused there', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/^按任意键/)).toBeHidden()
  await page.locator('header').getByRole('button', { name: '第 1 章' }).click()
  // Every state that the page is drawn in, from the open list on.
  await page.evaluate(() => {
    const states: string[] = []
    Object.assign(window, { __states: states })
    const look = () => {
      const chapter = /第 \d+ 章/.exec(document.querySelector('header')?.textContent ?? '')?.[0]
      const state = `${chapter} ${document.body.innerText.includes('按任意键') ? 'paused' : 'going on'}`
      if (states[states.length - 1] !== state) states.push(state)
      requestAnimationFrame(look)
    }
    look()
  })
  await page.getByRole('option', { name: '第 2 章', exact: true }).click()
  await expect(page.locator('header').getByRole('button', { name: '第 2 章' })).toBeVisible()
  await page.waitForTimeout(500)
  const states = await page.evaluate(() => (window as Window & { __states?: string[] }).__states)
  expect(states).toEqual(['第 1 章 paused', '第 2 章 going on'])
})

test('a word with a mistake that is left for another chapter is not counted there', async ({ page }) => {
  await page.goto('/')
  await start(page)
  await typeWords(page, 1)
  await page.keyboard.type('0')
  await page.waitForTimeout(400)
  await chooseChapter(page, 2)
  await expect.poll(async () => (await readRecords(page, 'wordRecords')).length).toBe(2)
  await typeWords(page, 1)
  await expect.poll(async () => (await readStorage(page, 'chapterProgress'))?.stats.wordRecordIds.length).toBeGreaterThan(0)
  await page.waitForTimeout(300)
  const words = await readRecords(page, 'wordRecords')
  const { chapter, stats } = await readStorage(page, 'chapterProgress')
  expect(chapter).toBe(1)
  expect(stats.wordRecordIds).toEqual(words.filter((word) => word.chapter === 1).map(({ id }) => id))
})

test('the message comes only after a change of the chapter, and starting over can be taken back', async ({ page }) => {
  await page.goto('/')
  await start(page)
  const first = await typeWords(page, 2)
  await chooseChapter(page, 2)
  await typeWords(page, 1)
  await chooseChapter(page, 1)
  await expect(toast(page)).toBeVisible()

  await page.getByRole('link', { name: '查看数据统计' }).click()
  await expect(page.getByRole('heading', { name: '数据统计', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect.poll(() => readWord(page)).toBe(first)
  await expect(toast(page)).toBeHidden()
  await reload(page)
  await expect.poll(() => readWord(page)).toBe(first)
  await expect(toast(page)).toBeHidden()

  await chooseChapter(page, 2)
  await chooseChapter(page, 1)
  await expect.poll(() => readWord(page)).toBe(first)
  await expectClear(page, '从头开始')
  await page.getByRole('button', { name: '从头开始' }).click()
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.getByRole('button', { name: '撤销' }).click()
  await expect.poll(() => readWord(page)).toBe(first)
})

test('a chapter that an older version has finished since starts over', async ({ page }) => {
  const progress = (chapter: number, index: number) => ({ dictId: 'cet4', chapter, index, order: Array.from({ length: 20 }, (_, i) => i) })
  const leftAt = Date.now() - 60_000
  await page.goto('/analysis')
  await expect(page.getByText('还没有练习数据')).toBeVisible()
  await page.evaluate(
    (timeStamp) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('chapterRecords', 'readwrite')
          transaction
            .objectStore('chapterRecords')
            .add({ dict: 'cet4', chapter: 0, timeStamp, time: 60, wordRecordIds: [], correctWordIndexes: [] })
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
    Math.floor(Date.now() / 1000) - 10,
  )
  await setStorage(page, {
    chapterPlaces: { 'cet4/0': { progress: progress(0, 5), leftAt }, 'cet4/1': { progress: progress(1, 5), leftAt } },
  })
  // The older version has left the user in the first chapter.
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await expect.poll(async () => Object.keys(await readStorage(page, 'chapterPlaces'))).toEqual(['cet4/1'])
  await chooseChapter(page, 2)
  await expect(page.getByText('从第 6 个词继续')).toBeVisible()
  await chooseChapter(page, 1)
  await expect.poll(() => readWord(page)).toBe('cancel')
})

test('a shuffled chapter keeps its order, and a word that became known does not move the place', async ({ page }) => {
  await setStorage(page, { randomConfig: { isOpen: true } })
  await page.goto('/')
  await start(page)
  await typeWords(page, 2)
  await page.keyboard.press('Control+k')
  await page.waitForTimeout(500)
  const word = await readWord(page)
  const { order, index } = await readStorage(page, 'chapterProgress')
  await chooseChapter(page, 2)
  await typeWords(page, 1)
  await chooseChapter(page, 1)
  await expect.poll(() => readWord(page)).toBe(word)
  await expect.poll(() => readStorage(page, 'chapterProgress')).toMatchObject({ chapter: 0, order, index })
})

test('without room in the storage, the practice goes on as before', async ({ page }) => {
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === 'chapterPlaces') throw new DOMException('full', 'QuotaExceededError')
      setItem.call(this, key, value)
    }
  })
  await page.goto('/')
  await start(page)
  await typeWords(page, 2)
  await chooseChapter(page, 2)
  const second = await typeWords(page, 1)
  await chooseChapter(page, 1)
  await expect.poll(() => readWord(page)).toBe('cancel')
  await chooseChapter(page, 2)
  await expect.poll(() => readWord(page)).toBe(second)
  await expect(page.getByRole('alert')).toBeHidden()
})

test('merging a backup keeps the places in the other chapters, and taking it back restores all of them', async ({ browser }) => {
  const other = await openDevice(browser)
  await start(other)
  await typeWords(other, 1)
  await openData(other)
  const backup = await saveBackup(other)

  const page = await openDevice(browser)
  await start(page)
  const first = await typeWords(page, 3)
  await chooseChapter(page, 2)
  const second = await typeWords(page, 2)
  const places = await readStorage(page, 'chapterPlaces')
  await openData(page)
  await merge(page, backup)
  await undoButton(page).click()
  await expect(page.getByText('已恢复到合并之前')).toBeVisible()
  await closeData(page)
  await expect.poll(() => readStorage(page, 'chapterPlaces')).toEqual(places)
  await expect.poll(() => readWord(page)).toBe(second)
  await chooseChapter(page, 1)
  await expect.poll(() => readWord(page)).toBe(first)
})

test('with two tabs open, which are always in the same chapter, both places are kept', async ({ page, context }) => {
  await page.goto('/')
  await start(page)
  await typeWords(page, 2)
  await chooseChapter(page, 2)
  const second = await typeWords(page, 1)

  const tab = await context.newPage()
  await tab.goto('/')
  await chooseChapter(tab, 1)
  await expect(toast(tab)).toBeVisible()
  // The page takes no keys before the list has faded out.
  await expect(tab.getByRole('listbox')).toHaveCount(0)
  await start(tab)
  const first = await typeWords(tab, 2)

  await page.bringToFront()
  await expect(page.locator('header').getByRole('button', { name: '第 1 章' })).toBeVisible()
  await chooseChapter(page, 2)
  await expect.poll(() => readWord(page)).toBe(second)
  await chooseChapter(page, 1)
  await expect.poll(() => readWord(page)).toBe(first)
})

test('the message also comes without a word typed in between, and for the last chapter chosen in the gallery', async ({ page }) => {
  await page.goto('/')
  await start(page)
  const first = await typeWords(page, 2)
  await chooseChapter(page, 2)
  await chooseChapter(page, 1)
  await expect.poll(() => readWord(page)).toBe(first)
  await expect(page.getByText('从第 3 个词继续')).toBeVisible()

  // A refresh is no change of the chapter.
  await reload(page)
  await expect.poll(() => readWord(page)).toBe(first)
  await expect(toast(page)).toBeHidden()

  await page.locator('header').getByRole('link', { name: 'CET-4' }).click()
  await page
    .getByRole('button', { name: /^CET-4 / })
    .first()
    .click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^第 1 章/ })
    .click()
  await expect.poll(() => readWord(page)).toBe(first)
  await expect(page.getByText('从第 3 个词继续')).toBeVisible()
  await typeWords(page, 1)
})
