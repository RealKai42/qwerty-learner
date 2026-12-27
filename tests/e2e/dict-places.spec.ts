import { type Page, closeNewDialog, expect, readWord, test } from './setup'

async function setStorage(page: Page, values: Record<string, unknown>) {
  await page.addInitScript((entries) => {
    Object.entries(entries).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value)))
  }, values)
}

const readStorage = (page: Page, key: string) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), key)

/** The fixture sets the first chapter of CET-4 on every load. Keep the place that the page has saved. */
async function reload(page: Page) {
  await setStorage(page, { currentDict: await readStorage(page, 'currentDict'), currentChapter: await readStorage(page, 'currentChapter') })
  await page.reload()
}

async function typeWords(page: Page, count: number) {
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  for (let i = 0; i < count; i += 1) {
    const word = await readWord(page)
    await page.keyboard.type(word, { delay: 60 })
    await expect.poll(() => readWord(page)).not.toBe(word)
  }
  return readWord(page)
}

async function openDictionary(page: Page, name: string) {
  await page.locator('header a[href$="/gallery"]').click()
  await page.getByRole('button', { name: new RegExp(`^${name} [四六]级`) }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
}

const chapterButton = (page: Page, number: number) => page.getByRole('dialog').getByRole('button', { name: new RegExp(`^第 ${number} 章`) })
const continueButton = (page: Page) => page.getByRole('button', { name: /^继续练习/ })

/** Opening a dictionary creates the tables. */
async function openDatabase(page: Page) {
  await openDictionary(page, 'CET-6')
  await expect(chapterButton(page, 1)).toBeVisible()
  await closeNewDialog(page)
  await page.keyboard.press('Escape')
  await expect(page).not.toHaveURL(/gallery/)
}

/** Adds practice records as an earlier version left them. */
async function addRecords(page: Page, records: { table: 'wordRecords' | 'chapterRecords'; chapter: number; timeStamp: number }[]) {
  await page.evaluate(
    (records) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction(['wordRecords', 'chapterRecords'], 'readwrite')
          records.forEach(({ table, chapter, timeStamp }) => {
            const details = table === 'wordRecords' ? { word: 'a', timing: [], wrongCount: 0, mistakes: {} } : { correctWordIndexes: [] }
            transaction.objectStore(table).add({ dict: 'cet6', chapter, timeStamp, ...details })
          })
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
    records,
  )
}

test('each dictionary opens at the word where the user left it, also after a refresh', async ({ page }) => {
  await setStorage(page, { currentChapter: 6 })
  await page.goto('/')
  const cet4Word = await typeWords(page, 2)

  await openDictionary(page, 'CET-6')
  await expect(continueButton(page)).toHaveCount(0)
  await chapterButton(page, 4).click()
  await expect(page.getByRole('button', { name: '第 4 章' })).toBeVisible()
  const cet6Word = await typeWords(page, 1)

  await openDictionary(page, 'CET-4')
  await expect(chapterButton(page, 7)).toHaveAttribute('aria-current', 'true')
  await expect(chapterButton(page, 7)).toContainText('第 3 词')
  await page.getByRole('button', { name: '继续练习 第 7 章' }).click()
  await expect.poll(() => readWord(page)).toBe(cet4Word)

  await reload(page)
  await expect.poll(() => readWord(page)).toBe(cet4Word)
  await openDictionary(page, 'CET-6')
  await expect(chapterButton(page, 4)).toContainText('第 2 词')
  await page.getByRole('button', { name: '继续练习 第 4 章' }).click()
  await expect.poll(() => readWord(page)).toBe(cet6Word)
})

test('a dictionary from before the places were saved opens after its last finished chapter', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await openDatabase(page)
  await addRecords(page, [
    { table: 'wordRecords', chapter: 8, timeStamp: 1000 },
    { table: 'chapterRecords', chapter: 8, timeStamp: 1000 },
    // A review has no chapter.
    { table: 'wordRecords', chapter: -1, timeStamp: 2000 },
  ])
  await openDictionary(page, 'CET-6')
  await expect(page.getByRole('button', { name: '继续练习 第 10 章' })).toBeVisible()
  await expect(chapterButton(page, 10)).toHaveAttribute('aria-current', 'true')
  await closeNewDialog(page)

  await addRecords(page, [{ table: 'wordRecords', chapter: 11, timeStamp: 3000 }])
  await page.getByRole('button', { name: /^CET-6 六级/ }).click()
  await expect(page.getByRole('button', { name: '继续练习 第 12 章' })).toBeVisible()
})

test('records that are newer than the saved place win, as after an import', async ({ page }) => {
  await setStorage(page, { dictPlaces: { cet6: { chapter: 2, progress: null, leftAt: 5000 } } })
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await openDatabase(page)
  await addRecords(page, [{ table: 'wordRecords', chapter: 11, timeStamp: 4000 }])
  await openDictionary(page, 'CET-6')
  await expect(page.getByRole('button', { name: '继续练习 第 3 章' })).toBeVisible()
  await closeNewDialog(page)

  await addRecords(page, [{ table: 'wordRecords', chapter: 11, timeStamp: 6000 }])
  await page.getByRole('button', { name: /^CET-6 六级/ }).click()
  await expect(page.getByRole('button', { name: '继续练习 第 12 章' })).toBeVisible()
})

test('the word book and a review do not lose the place from before them', async ({ page }) => {
  await setStorage(page, { currentChapter: 6 })
  await page.goto('/')
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await page.keyboard.press('Control+b')
  await expect(page.getByRole('button', { name: '移出生词本' })).toBeVisible()
  await page.keyboard.type('0')
  await page.waitForTimeout(400)
  await page.keyboard.press('Enter')
  const word = await typeWords(page, 2)

  // From the word book to another dictionary.
  await page.getByRole('link', { name: '查看生词本' }).click()
  await page.getByRole('button', { name: '开始练习' }).click()
  await expect(page.getByRole('link', { name: '生词本', exact: true })).toBeVisible()
  await openDictionary(page, 'CET-6')
  await chapterButton(page, 4).click()
  await openDictionary(page, 'CET-4')
  await page.getByRole('button', { name: '继续练习 第 7 章' }).click()
  await expect.poll(() => readWord(page)).toBe(word)

  // From a review to the word book, and from there to another dictionary.
  await openDictionary(page, 'CET-4')
  await page.getByRole('radio', { name: '错题复习' }).click()
  await page.getByRole('button', { name: '开始复习' }).click()
  await expect(page.getByRole('link', { name: /错题复习/ })).toBeVisible()
  await page.getByRole('link', { name: '查看生词本' }).click()
  await page.getByRole('button', { name: '开始练习' }).click()
  await page.getByRole('link', { name: '查看生词本' }).click()
  await expect(page.getByRole('button', { name: '回到 CET-4 第 7 章' })).toBeVisible()
  await page.keyboard.press('Escape')
  await openDictionary(page, 'CET-6')
  await page.getByRole('button', { name: '继续练习 第 4 章' }).click()
  await openDictionary(page, 'CET-4')
  await page.getByRole('button', { name: '继续练习 第 7 章' }).click()
  await expect.poll(() => readWord(page)).toBe(word)
})

test('switching between the error book, a review, the word book, and dictionaries keeps every place', async ({ page }) => {
  const startPractice = async (list: string) => {
    await page.getByRole('link', { name: `查看${list}` }).click()
    await page.getByRole('button', { name: '开始练习' }).click()
    await expect(page.getByRole('link', { name: list, exact: true })).toBeVisible()
    await expect(page.getByText(/按任意键/)).toBeVisible()
  }
  await setStorage(page, { currentChapter: 6 })
  await page.goto('/')
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await page.keyboard.press('Control+b')
  await expect(page.getByRole('button', { name: '移出生词本' })).toBeVisible()
  // Two mistaken words, so that the practice of the error book has a place of its own.
  for (let i = 0; i < 2; i += 1) {
    await page.keyboard.type('0')
    await page.waitForTimeout(400)
    const word = await readWord(page)
    await page.keyboard.type(word, { delay: 60 })
    await expect.poll(() => readWord(page)).not.toBe(word)
  }
  const cet4Word = await readWord(page)

  await startPractice('错题本')
  const secondMistake = await typeWords(page, 1)
  await reload(page)
  await expect(page.getByRole('link', { name: '错题本', exact: true })).toBeVisible()
  await expect.poll(() => readWord(page)).toBe(secondMistake)

  await startPractice('生词本')
  await openDictionary(page, 'CET-4')
  await page.getByRole('radio', { name: '错题复习' }).click()
  await page.getByRole('button', { name: '开始复习' }).click()
  await expect(page.getByRole('link', { name: /错题复习/ })).toBeVisible()
  await startPractice('错题本')
  await expect.poll(() => readWord(page)).not.toBe(secondMistake)

  await openDictionary(page, 'CET-6')
  await chapterButton(page, 4).click()
  await expect(page.getByRole('button', { name: '第 4 章' })).toBeVisible()
  const cet6Word = await typeWords(page, 1)
  await startPractice('错题本')
  await reload(page)
  await startPractice('生词本')
  await page.getByRole('link', { name: '查看错题本' }).click()
  await page.getByRole('button', { name: '回到 CET-6 第 4 章' }).click()
  await expect.poll(() => readWord(page)).toBe(cet6Word)

  await openDictionary(page, 'CET-4')
  await page.getByRole('button', { name: '继续练习 第 7 章' }).click()
  await expect.poll(() => readWord(page)).toBe(cet4Word)
  await reload(page)
  await expect.poll(() => readWord(page)).toBe(cet4Word)
  await openDictionary(page, 'CET-6')
  await page.getByRole('button', { name: '继续练习 第 4 章' }).click()
  await expect.poll(() => readWord(page)).toBe(cet6Word)
})

test('a place that another tab saved is not lost', async ({ page, context }) => {
  await page.goto('/')
  const cet4Word = await typeWords(page, 3)

  // The second tab continues at the same word, and moves on to another dictionary.
  const other = await context.newPage()
  await other.route('**/dict.youdao.com/**', (route) => route.abort())
  await other.goto('/')
  await expect.poll(() => readWord(other)).toBe(cet4Word)
  await openDictionary(other, 'CET-6')
  await chapterButton(other, 5).click()
  await typeWords(other, 2)

  await page.bringToFront()
  await openDictionary(page, 'CET-4')
  await expect(chapterButton(page, 1)).toContainText('第 4 词')
  await continueButton(page).click()
  await expect.poll(() => readWord(page)).toBe(cet4Word)
  const places = await readStorage(page, 'dictPlaces')
  expect(places.cet4.progress.index).toBe(3)
  expect(places.cet6.chapter).toBe(4)
})

test('a tab that only follows another one does not save its place', async ({ page, context }) => {
  const other = await context.newPage()
  await other.route('**/dict.youdao.com/**', (route) => route.abort())
  // It would come a moment later, when the first tab can already have finished the chapter.
  await other.addInitScript(() => {
    const saved: string[] = []
    Object.assign(window, { __saved: saved })
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (this: Storage, key: string, value: string) {
      if (key === 'chapterProgress' && value !== 'null') saved.push(value)
      setItem.call(this, key, value)
    }
  })
  const countSaved = () => other.evaluate(() => (window as Window & { __saved?: string[] }).__saved?.length)
  await other.goto('/')
  await expect.poll(() => readWord(other)).not.toBe('')

  await page.bringToFront()
  await page.goto('/')
  const word = await typeWords(page, 3)
  await expect.poll(() => readWord(other)).toBe(word)
  await other.waitForTimeout(300)
  expect(await countSaved()).toBe(0)

  // Once the user types there, it does.
  await page.close()
  await typeWords(other, 1)
  await expect.poll(countSaved).toBeGreaterThan(0)
  expect((await readStorage(other, 'chapterProgress')).index).toBe(4)
})

test('a removed dictionary does not change the place in the one before the last word list', async ({ page }) => {
  await setStorage(page, {
    currentDict: 'removed-dictionary',
    dictPlaces: { cet6: { chapter: 8, progress: null, leftAt: 5000 } },
    wordBookPractice: {
      words: [{ name: 'cancel', trans: ['取消'], usphone: '', ukphone: '', language: 'en', languageCategory: 'en', dict: 'cet4' }],
      previous: { dictId: 'cet6', chapter: 2, name: 'CET-6 第 3 章', progress: null },
    },
  })
  await page.goto('/gallery')
  await page.getByRole('button', { name: /^CET-4 四级/ }).click()
  await chapterButton(page, 2).click()
  await expect(page.getByRole('button', { name: '第 2 章' })).toBeVisible()
  expect((await readStorage(page, 'dictPlaces')).cet6.chapter).toBe(8)
})

test('someone who was in a dictionary that the site has removed goes on with CET-4', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const progress = { dictId: 'IELTS-oral-900', chapter: 3, index: 5, order: [] }
  await setStorage(page, {
    currentDict: 'IELTS-oral-900',
    currentChapter: 3,
    chapterProgress: progress,
    dictPlaces: { cet4: { chapter: 6, progress: null, leftAt: 5000 }, 'IELTS-oral-900': { chapter: 3, progress, leftAt: 6000 } },
    sentenceDict: { dictId: 'code-review-github', wordDictId: 'IELTS-oral-900' },
  })
  await page.goto('/sentences')
  await expect(page.getByText(/CET-4/).first()).toBeVisible()
  await page.goto('/gallery')
  await expect(page.getByRole('button', { name: /^CET-4 四级/ }).first()).toBeVisible()
  await page.goto('/')
  await expect(page.getByRole('button', { name: '第 7 章' })).toBeVisible()
  await expect.poll(() => readWord(page)).not.toBe('')
  expect(await readStorage(page, 'currentDict')).toBe('cet4')
  expect(errors).toEqual([])
})

test('a word list offers no way back to a removed dictionary', async ({ page }) => {
  await setStorage(page, {
    currentDict: 'word-book',
    wordBookPractice: {
      words: [
        { name: 'cancel', trans: ['取消'], usphone: '', ukphone: '', language: 'en', languageCategory: 'en', dict: 'IELTS-oral-900' },
      ],
      previous: { dictId: 'IELTS-oral-900', chapter: 2, name: '雅思口语 900 句 第 3 章', progress: null },
    },
  })
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await expect(page.getByText(/雅思口语/)).toHaveCount(0)
})

test('a finished chapter leads to the next one, except after the last', async ({ page }) => {
  const finishChapter = async () => {
    await expect.poll(() => readWord(page)).not.toBe('')
    await page.keyboard.press('Enter')
    await expect(page.getByText(/按任意键/)).toBeHidden()
    const repeatButton = page.getByRole('button', { name: '重复本章' })
    while (!(await repeatButton.isVisible())) {
      const word = await readWord(page)
      await page.keyboard.type(word, { delay: 20 })
      await expect.poll(async () => (await repeatButton.isVisible()) || (await readWord(page)) !== word).toBe(true)
    }
    // The record is saved in the background.
    await page.waitForTimeout(300)
    await page.keyboard.press('Escape')
    await expect(repeatButton).toBeHidden()
  }
  // Chapter 131 is the last one, and has 7 words.
  await setStorage(page, { currentChapter: 130 })
  await page.goto('/')
  await finishChapter()
  await openDictionary(page, 'CET-4')
  await expect(page.getByRole('button', { name: '再练一遍' })).toBeVisible()

  await chapterButton(page, 3).click()
  await expect(page.getByRole('button', { name: '第 3 章' })).toBeVisible()
  await finishChapter()
  // While the dictionary is still the current one, and after a visit to another one.
  await openDictionary(page, 'CET-4')
  await expect(page.getByRole('button', { name: '继续练习 第 4 章' })).toBeVisible()
  await closeNewDialog(page)
  await page.getByRole('button', { name: /^CET-6 六级/ }).click()
  await chapterButton(page, 5).click()
  await openDictionary(page, 'CET-4')
  await expect(chapterButton(page, 4)).toHaveAttribute('aria-current', 'true')
  await page.getByRole('button', { name: '继续练习 第 4 章' }).click()
  await expect(page.getByRole('button', { name: '第 4 章' })).toBeVisible()

  // The finished chapter can be practiced again, and is then the place to go on.
  await openDictionary(page, 'CET-4')
  await chapterButton(page, 3).click()
  await expect(page.getByRole('button', { name: '第 3 章' })).toBeVisible()
  await typeWords(page, 1)
  await openDictionary(page, 'CET-4')
  await expect(page.getByRole('button', { name: '继续练习 第 3 章' })).toBeVisible()
})
