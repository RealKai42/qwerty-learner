import { type Page, expect, readWord, test } from './setup'
import { readFileSync } from 'node:fs'

const cet4 = Array.from(
  new Set<string>(JSON.parse(readFileSync('public/dicts/CET4_T.json', 'utf8')).map(({ name }: { name: string }) => name)),
)

// The words are on show, so that a test can read which one comes.
test.beforeEach(({ page }) =>
  page.addInitScript(() => localStorage.setItem('mistakesConfig', '{"isDictation":false,"isTransVisible":true}')),
)

/** Opens the review of CET-4 with these practice records from earlier, oldest first. */
async function openReview(page: Page, records: { word: string; wrongCount: number }[]) {
  // This visit creates the database.
  await page.goto('/error-book')
  await expect(page.getByText('还没有错词')).toBeVisible()
  await page.evaluate(
    (records) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('wordRecords', 'readwrite')
          records.forEach((record, i) =>
            transaction
              .objectStore('wordRecords')
              .add({ dict: 'cet4', chapter: 0, timing: [100], mistakes: {}, timeStamp: 1700000000 + i, ...record }),
          )
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
    records,
  )
  await page.goto('/gallery')
  await page
    .getByRole('button', { name: /^CET-4 四级/ })
    .first()
    .click()
  await page.getByRole('radio', { name: '错题复习' }).click()
  await page.getByRole('button', { name: '开始复习' }).click()
}

async function typeWord(page: Page, word: string) {
  await expect.poll(() => readWord(page)).toBe(word)
  await page.keyboard.type(word, { delay: 40 })
}

test('a review has the 20 words with the most mistakes, and goes on with the rest', async ({ page }) => {
  // The later a word is in this list, the more often and the more recently it was mistyped.
  const words = cet4.filter((word) => /^[a-z]{3,7}$/.test(word)).slice(40, 63)
  await openReview(
    page,
    words.map((word, i) => ({ word, wrongCount: i + 1 })),
  )
  const order = [...words].reverse()
  await expect.poll(() => readWord(page)).toBe(order[0])
  await page.keyboard.press('Enter')
  for (const word of order.slice(0, 20)) await typeWord(page, word)

  await page.getByRole('button', { name: '再复习 3 词' }).click()
  for (const word of order.slice(20)) await typeWord(page, word)
  await expect(page.getByRole('button', { name: '练习其他章节' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^再复习/ })).toBeHidden()
})

test('words typed correctly since their last mistake come last', async ({ page }) => {
  await openReview(page, [
    { word: 'cancel', wrongCount: 9 },
    { word: 'numerous', wrongCount: 1 },
    { word: 'cancel', wrongCount: 0 },
  ])
  await expect.poll(() => readWord(page)).toBe('numerous')
  await page.keyboard.press('Enter')
  await typeWord(page, 'numerous')
  await typeWord(page, 'cancel')
  await expect(page.getByRole('button', { name: '练习其他章节' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^再复习/ })).toBeHidden()
})

test.describe('in random order', () => {
  const words = cet4.filter((word) => /^[a-z]{3,7}$/.test(word)).slice(40, 48)

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('randomConfig', '{"isOpen":true}'))
    await openReview(
      page,
      words.map((word, i) => ({ word, wrongCount: i + 1 })),
    )
    await expect.poll(() => readWord(page)).not.toBe('')
    await page.keyboard.press('Enter')
    await expect(page.getByText(/按任意键/)).toBeHidden()
  })

  /** Types the words that come up, and returns them. */
  async function typeWords(page: Page, count: number): Promise<string[]> {
    const typed: string[] = []
    for (let i = 0; i < count; i += 1) {
      const word = await readWord(page)
      await page.keyboard.type(word, { delay: 40 })
      typed.push(word)
      // The last word stays until the results.
      if (typed.length < count) await expect.poll(() => readWord(page)).not.toBe(word)
    }
    return typed
  }

  async function goOn(page: Page, last: string) {
    await expect.poll(() => readWord(page)).not.toBe(last)
    await expect.poll(() => readWord(page)).not.toBe('')
    await page.keyboard.press('Enter')
    await expect(page.getByText(/按任意键/)).toBeHidden()
  }

  test('a refresh keeps the order, so that every word comes up once', async ({ page }) => {
    const typed = await typeWords(page, 3)
    await expect.poll(() => readWord(page)).not.toBe(typed[2])
    const next = await readWord(page)
    await page.reload()
    await expect.poll(() => readWord(page)).toBe(next)
    await goOn(page, typed[2])
    typed.push(...(await typeWords(page, 2)))
    await expect.poll(() => readWord(page)).not.toBe(typed[4])
    await page.reload()
    await goOn(page, typed[4])
    typed.push(...(await typeWords(page, 3)))
    await expect(page.getByRole('button', { name: '练习其他章节' })).toBeVisible()
    expect([...typed].sort()).toEqual([...words].sort())
  })

  test('the review goes on in the same order after a restart and a visit to the dictionaries', async ({ page }) => {
    await typeWords(page, 2)
    await page.getByRole('button', { name: '暂停' }).hover()
    await page.getByRole('button', { name: '重新开始' }).click()
    const typed = await typeWords(page, 3)
    await expect.poll(() => readWord(page)).not.toBe(typed[2])
    const next = await readWord(page)

    await page.goto('/gallery')
    await page
      .getByRole('button', { name: /^CET-4 四级/ })
      .first()
      .click()
    await page.getByRole('radio', { name: '错题复习' }).click()
    await page.getByRole('button', { name: '继续当前进度' }).click()
    await expect.poll(() => readWord(page)).toBe(next)
    await goOn(page, typed[2])
    typed.push(...(await typeWords(page, 5)))
    await expect(page.getByRole('button', { name: '练习其他章节' })).toBeVisible()
    expect([...typed].sort()).toEqual([...words].sort())
  })

  const readPlace = (page: Page) =>
    page.evaluate(() => JSON.parse(localStorage.getItem('reviewModeInfo') ?? '{}').reviewRecord.index as number)

  const readSavedReview = (page: Page) =>
    page.evaluate(
      () =>
        new Promise<{ index: number }>((resolve) => {
          const open = indexedDB.open('RecordDB')
          open.onsuccess = () => {
            const request = open.result.transaction('reviewRecords').objectStore('reviewRecords').getAll()
            request.onsuccess = () => {
              open.result.close()
              resolve(request.result[0])
            }
          }
        }),
    )

  /** The browser drops what is still being written to the database when the page closes. */
  const dropDatabaseWrites = (page: Page) =>
    page.evaluate(() => {
      const put = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<typeof put>) {
        const request = put.apply(this, args)
        if (this.name === 'reviewRecords') this.transaction.abort()
        return request
      }
    })

  async function continueInGallery(page: Page, place: string) {
    await page.goto('/gallery')
    await page
      .getByRole('button', { name: /^CET-4 四级/ })
      .first()
      .click()
    await page.getByRole('radio', { name: '错题复习' }).click()
    await expect(page.getByText(place)).toBeVisible()
    await page.getByRole('button', { name: '继续当前进度' }).click()
  }

  test('the review goes on at the right word although the page closed before the database was done', async ({ page }) => {
    const typed = await typeWords(page, 2)
    await expect.poll(() => readWord(page)).not.toBe(typed[1])
    await dropDatabaseWrites(page)
    const [last] = await typeWords(page, 1)
    await expect.poll(() => readPlace(page)).toBe(3)
    await expect.poll(() => readWord(page)).not.toBe(last)
    const next = await readWord(page)

    await continueInGallery(page, '4 / 8')
    await expect.poll(() => readWord(page)).toBe(next)
  })

  const fillStorage = () => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (this: Storage, key: string, value: string) {
      if (key === 'reviewModeInfo') throw new DOMException('Full', 'QuotaExceededError')
      setItem.call(this, key, value)
    }
  }

  test('a refresh with a full storage goes on at the place in the database, and does not write over it', async ({ page }) => {
    const typed = await typeWords(page, 1)
    await expect.poll(() => readWord(page)).not.toBe(typed[0])
    await page.evaluate(fillStorage)
    await page.addInitScript(fillStorage)
    typed.push(...(await typeWords(page, 3)))
    await expect.poll(() => readWord(page)).not.toBe(typed[3])
    const next = await readWord(page)
    await expect.poll(() => readSavedReview(page)).toMatchObject({ index: 4 })
    expect(await readPlace(page)).toBe(1)

    await page.reload()
    await expect.poll(() => readWord(page)).toBe(next)
    await goOn(page, typed[3])
    typed.push(...(await typeWords(page, 1)))
    await expect.poll(() => readSavedReview(page)).toMatchObject({ index: 5 })
    await expect.poll(() => readWord(page)).not.toBe(typed[4])
    typed.push(...(await typeWords(page, 3)))
    await expect(page.getByRole('button', { name: '练习其他章节' })).toBeVisible()
    expect([...typed].sort()).toEqual([...words].sort())
  })

  test('the review goes on at the right word although the storage is full', async ({ page }) => {
    const typed = await typeWords(page, 1)
    await expect.poll(() => readWord(page)).not.toBe(typed[0])
    await page.evaluate(fillStorage)
    const [, last] = await typeWords(page, 2)
    await expect.poll(() => readWord(page)).not.toBe(last)
    const next = await readWord(page)
    // The database is done by now.
    await page.waitForTimeout(500)
    expect(await readPlace(page)).toBe(1)

    await continueInGallery(page, '4 / 8')
    await expect.poll(() => readWord(page)).toBe(next)
  })

  test('a review that starts over does not go on at the place from before', async ({ page }) => {
    const typed = await typeWords(page, 4)
    await expect.poll(() => readWord(page)).not.toBe(typed[3])
    await page.getByRole('button', { name: '暂停' }).hover()
    await page.getByRole('button', { name: '重新开始' }).click()
    await dropDatabaseWrites(page)
    const [first] = await typeWords(page, 1)
    await expect.poll(() => readPlace(page)).toBe(1)
    await expect.poll(() => readWord(page)).not.toBe(first)
    const next = await readWord(page)

    await continueInGallery(page, '2 / 8')
    await expect.poll(() => readWord(page)).toBe(next)
  })

  test('a review that starts over is at its first word after a refresh, also before a word is typed', async ({ page }) => {
    const typed = await typeWords(page, 3)
    await expect.poll(() => readWord(page)).not.toBe(typed[2])
    await page.getByRole('button', { name: '暂停' }).hover()
    await page.getByRole('button', { name: '重新开始' }).click()
    await expect.poll(() => readPlace(page)).toBe(0)
    await page.reload()
    await expect.poll(() => readWord(page)).not.toBe('')
    expect(await readPlace(page)).toBe(0)
    await expect(page.getByText('按任意键开始')).toBeVisible()

    // Taking it back goes to the old place, also after a refresh.
    await page.keyboard.press('Enter')
    const again = await typeWords(page, 2)
    await expect.poll(() => readWord(page)).not.toBe(again[1])
    const next = await readWord(page)
    await page.getByRole('button', { name: '暂停' }).hover()
    await page.getByRole('button', { name: '重新开始' }).click()
    await expect.poll(() => readPlace(page)).toBe(0)
    await page.getByRole('button', { name: '撤销' }).click()
    await expect.poll(() => readPlace(page)).toBe(2)
    await page.reload()
    await expect.poll(() => readWord(page)).toBe(next)
  })

  const readChapterLengths = (page: Page) =>
    page.evaluate(
      () =>
        new Promise<number[]>((resolve) => {
          const open = indexedDB.open('RecordDB')
          open.onsuccess = () => {
            const request = open.result.transaction('chapterRecords').objectStore('chapterRecords').getAll()
            request.onsuccess = () => {
              open.result.close()
              resolve(request.result.map(({ wordCount }: { wordCount: number }) => wordCount))
            }
          }
        }),
    )

  test('a refresh after the last word goes back to the dictionary, and does not count its last word as another review', async ({
    page,
  }) => {
    await typeWords(page, 8)
    await expect(page.getByRole('button', { name: '练习其他章节' })).toBeVisible()
    await expect.poll(() => readChapterLengths(page)).toHaveLength(1)

    await page.reload()
    await expect(page.getByText('按任意键开始')).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(page.getByText(/按任意键/)).toBeHidden()
    await expect(page.locator('header').getByRole('button', { name: '第 1 章' })).toBeVisible()
    const [first] = await typeWords(page, 1)
    await expect.poll(() => readWord(page)).not.toBe(first)
    expect(await readChapterLengths(page)).toHaveLength(1)

    // There is nothing to go on with in the review.
    await page.goto('/gallery')
    await page
      .getByRole('button', { name: /^CET-4 四级/ })
      .first()
      .click()
    await page.getByRole('radio', { name: '错题复习' }).click()
    await expect(page.getByRole('button', { name: '开始复习' })).toBeVisible()
    await expect(page.getByRole('button', { name: '继续当前进度' })).toBeHidden()
  })

  test('the same holds when the last word was skipped', async ({ page }) => {
    const typed = await typeWords(page, 7)
    await expect.poll(() => readWord(page)).not.toBe(typed[6])
    await page.keyboard.press('Control+Shift+ArrowRight')
    await expect(page.getByRole('button', { name: '练习其他章节' })).toBeVisible()
    await expect.poll(() => readChapterLengths(page)).toHaveLength(1)

    await page.reload()
    await expect(page.getByText('按任意键开始')).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(page.getByText(/按任意键/)).toBeHidden()
    const [first] = await typeWords(page, 1)
    await expect.poll(() => readWord(page)).not.toBe(first)
    expect(await readChapterLengths(page)).toHaveLength(1)
  })

  test('the results stay when the same review is open in another tab', async ({ page, context }) => {
    const typed = await typeWords(page, 3)
    await expect.poll(() => readWord(page)).not.toBe(typed[2])
    const other = await context.newPage()
    await other.goto('/')
    await expect.poll(() => readWord(other)).not.toBe('')
    await page.bringToFront()
    if (await page.getByText(/按任意键/).isVisible()) await page.keyboard.press('Enter')
    await expect(page.getByText(/按任意键/)).toBeHidden()
    await typeWords(page, 5)

    const results = page.getByRole('button', { name: '练习其他章节' })
    await expect(results).toBeVisible()
    // The other tab has heard of it by then.
    await expect(other.getByText('按任意键开始')).toBeVisible()
    await page.waitForTimeout(500)
    await expect(results).toBeVisible()
  })

  test('goes on with a review from a version that did not save the order', async ({ page }) => {
    await typeWords(page, 1)
    await page.evaluate(() => {
      const info = JSON.parse(localStorage.getItem('reviewModeInfo') ?? '{}')
      delete info.reviewRecord.order
      info.reviewRecord.index = 3
      localStorage.setItem('reviewModeInfo', JSON.stringify(info))
    })
    await page.reload()
    // Later refreshes keep this place.
    const order = [...words].reverse()
    await expect.poll(() => readWord(page)).toBe(order[3])
    await goOn(page, '')
    await typeWord(page, order[3])
    await expect.poll(() => readWord(page)).toBe(order[4])
    await page.reload()
    await expect.poll(() => readWord(page)).toBe(order[4])
  })
})

test('a review begins and goes on although the browser is out of space', async ({ page }) => {
  await page.addInitScript(() => {
    if (location.protocol === 'about:') return
    const { add, put } = IDBObjectStore.prototype
    const fail = (method: typeof add) =>
      function (this: IDBObjectStore, ...args: Parameters<typeof add>) {
        if (this.name === 'reviewRecords') throw new DOMException('full', 'QuotaExceededError')
        return method.apply(this, args)
      }
    IDBObjectStore.prototype.add = fail(add)
    IDBObjectStore.prototype.put = fail(put)
  })
  await openReview(page, [
    { word: 'cancel', wrongCount: 2 },
    { word: 'explosive', wrongCount: 1 },
  ])
  await expect.poll(() => readWord(page)).toMatch(/^(cancel|explosive)$/)
  const first = (await readWord(page)) as string
  const second = first === 'cancel' ? 'explosive' : 'cancel'
  await page.keyboard.press('Enter')
  await typeWord(page, first)
  await expect.poll(() => readWord(page)).toBe(second)
  // The place is in the local storage, and the gallery finds it there too.
  await page.goto('/gallery')
  await page
    .getByRole('button', { name: /^CET-4 四级/ })
    .first()
    .click()
  await page.getByRole('radio', { name: '错题复习' }).click()
  await expect(page.getByText('2 / 2')).toBeVisible()
  await page.getByRole('button', { name: '继续当前进度' }).click()
  await expect.poll(() => readWord(page)).toBe(second)
  await page.reload()
  await expect.poll(() => readWord(page)).toBe(second)
  await page.keyboard.press('Enter')
  await typeWord(page, second)
  await expect(page.getByRole('button', { name: '练习其他章节' })).toBeVisible()
})
