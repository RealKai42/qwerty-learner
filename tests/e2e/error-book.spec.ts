import { DAY, addData, wordRecord } from './backup-helpers'
import { PHONE_OPTIONS, emulatePhone, getKey, setBefore } from './phone-helpers'
import { type Page, expect, readWord, test } from './setup'
import { readFileSync } from 'node:fs'

// The words are on show, so that a test can read which one comes.
test.beforeEach(({ page }) =>
  page.addInitScript(() => localStorage.setItem('mistakesConfig', '{"isDictation":false,"isTransVisible":true}')),
)

type Mistake = { word: string; dict: string; wrongCount: number; chapter?: number; timeStamp?: number; isPeeked?: boolean }

const wordsOf = (file: string): string[] =>
  JSON.parse(readFileSync(`public/dicts/${file}`, 'utf8')).map(({ name }: { name: string }) => name)

/** Runs on every load after the fixture, which would otherwise put the page back to CET-4. */
async function setStorage(page: Page, values: Record<string, unknown>) {
  await page.addInitScript((entries) => {
    Object.entries(entries).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value)))
  }, values)
}

/** Opens the error book with these mistakes from earlier practice. */
async function openErrorBook(page: Page, mistakes: Mistake[]) {
  // This visit creates the database.
  await page.goto('/error-book')
  await expect(page.getByText('还没有错词')).toBeVisible()
  await page.evaluate(
    (records) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('wordRecords', 'readwrite')
          const store = transaction.objectStore('wordRecords')
          records.forEach((record, i) => store.add({ chapter: 0, timing: [100, 100], mistakes: {}, timeStamp: 1700000000 + i, ...record }))
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
          transaction.onerror = () => reject(transaction.error)
        }
      }),
    mistakes,
  )
  await page.reload()
  await expect(page.getByRole('listitem').first()).toBeVisible()
}

async function readMistakes(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const all = open.result.transaction('wordRecords').objectStore('wordRecords').getAll()
          all.onsuccess = () => {
            open.result.close()
            resolve(all.result.filter((item) => item.wrongCount > 0).map((item) => `${item.word} ${item.dict} ${item.chapter}`))
          }
        }
      }),
  )
}

/** Lets a test keep the database busy with the practice records, as many of them do. */
async function slowDownRecords(page: Page) {
  await page.addInitScript(() => {
    const getAll = IDBObjectStore.prototype.getAll
    IDBObjectStore.prototype.getAll = function (this: IDBObjectStore, ...args) {
      if (this.name !== 'wordRecords' || !sessionStorage.getItem('isSlow')) return getAll.apply(this, args)
      const request = {} as IDBRequest
      const next = () => {
        const isSlow = sessionStorage.getItem('isSlow')
        const step = isSlow ? this.count() : getAll.apply(this, args)
        step.onsuccess = (event) => (isSlow ? next() : request.onsuccess?.call(request, event))
      }
      next()
      return request
    }
  })
  return (isSlow: boolean) =>
    page.evaluate((isSlow) => (isSlow ? sessionStorage.setItem('isSlow', 'true') : sessionStorage.removeItem('isSlow')), isSlow)
}

const startButton = (page: Page) => page.getByRole('button', { name: '开始练习' })

async function startTyping(page: Page, firstWord: string) {
  await expect.poll(() => readWord(page)).toBe(firstWord)
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
}

async function typeWord(page: Page, word: string) {
  await expect.poll(() => readWord(page)).toBe(word)
  await page.keyboard.type(word, { delay: 40 })
}

test('practices the mistakes of all dictionaries in the order of the list', async ({ page }) => {
  await openErrorBook(page, [
    { word: 'cancel', dict: 'cet4', wrongCount: 1 },
    { word: 'numerous', dict: 'cet6', wrongCount: 3 },
    // The same word from another dictionary is practiced once.
    { word: 'numerous', dict: 'cet4', wrongCount: 2 },
    // An older version had this dictionary.
    { word: 'ghost', dict: 'removed-dictionary', wrongCount: 9 },
  ])
  await expect(page.getByRole('listitem')).toHaveCount(4)
  await startButton(page).click()

  await expect(page.getByRole('link', { name: '错题本', exact: true })).toBeVisible()
  await startTyping(page, 'numerous')
  await page.keyboard.type('x')
  await page.waitForTimeout(400)
  await typeWord(page, 'numerous')
  await typeWord(page, 'cancel')
  await expect(page.getByRole('button', { name: '返回错题本' })).toBeVisible()
  await expect(page.getByRole('button', { name: '下一章' })).toBeHidden()

  // The new mistake counts for the dictionary of the word.
  expect((await readMistakes(page)).slice(4)).toEqual(['numerous cet6 -1'])

  await page.keyboard.press('Enter')
  await page.waitForURL('**/error-book')
  await expect(page.getByRole('listitem').filter({ hasText: 'CET-6' })).toContainText('错 4 次')
  // All of its words are done, so the practice is at the dictionary again.
  await expect(page.getByRole('button', { name: '回到 CET-4 第 1 章' })).toBeHidden()
  await page.getByRole('button', { name: '返回练习' }).click()
  await expect(page.getByRole('link', { name: 'CET-4' })).toBeVisible()
  await expect.poll(() => readWord(page)).toBe('cancel')
})

test('words that were right again on later days come after the others, and come back with the next mistake', async ({ page }) => {
  const day = (daysAgo: number) => Math.floor(Date.now() / 1000) - daysAgo * 86_400
  const right = (word: string, daysAgo: number, more: Partial<Mistake> = {}) => ({
    word,
    dict: 'cet4',
    wrongCount: 0,
    timeStamp: day(daysAgo),
    ...more,
  })
  await openErrorBook(page, [
    // Most mistakes of all, and right a day later and four days after that, once in another dictionary.
    { word: 'cancel', dict: 'cet4', wrongCount: 9, timeStamp: day(10) },
    { word: 'explosive', dict: 'cet4', wrongCount: 5, timeStamp: day(10) },
    { word: 'numerous', dict: 'cet4', wrongCount: 3, timeStamp: day(10) },
    { word: 'govern', dict: 'cet4', wrongCount: 1, timeStamp: day(10) },
    // Right many times, but all on the day of the mistake.
    right('explosive', 10),
    right('explosive', 10),
    right('explosive', 10),
    right('cancel', 9),
    right('numerous', 9),
    right('cancel', 5, { dict: 'cet6' }),
    // The answer was in view.
    right('numerous', 5, { isPeeked: true }),
  ])
  const names = () => page.getByRole('button', { name: /的详细记录$/ }).allTextContents()
  const note = page.getByText('后来隔几天再练都对了的词，排在后面')
  await expect.poll(names).toEqual(['explosive', 'numerous', 'govern', 'cancel'])
  await expect(note).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'cancel' })).toContainText('错 9 次')
  await page.getByRole('button', { name: '排序' }).click()
  await page.getByText('错误从少到多').click()
  await expect.poll(names).toEqual(['govern', 'numerous', 'explosive', 'cancel'])

  // The practice has the order of the list, and nothing is deleted.
  await startButton(page).click()
  await startTyping(page, 'govern')
  for (const word of ['govern', 'numerous', 'explosive']) await typeWord(page, word)
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.type('x')
  await page.waitForTimeout(400)
  await typeWord(page, 'cancel')
  await page.getByRole('button', { name: '返回错题本' }).click()
  await page.waitForURL('**/error-book')
  await expect.poll(names).toEqual(['govern', 'numerous', 'explosive', 'cancel'])
  await expect(note).toBeHidden()
  await expect(page.getByRole('listitem').filter({ hasText: 'cancel' })).toContainText('错 10 次')
})

test('an answer on a card counts like the typing on that day', async ({ page }) => {
  const day = (daysAgo: number) => Math.floor(Date.now() / 1000) - daysAgo * 86_400
  const right = (word: string, daysAgo: number) => ({ word, dict: 'cet4', wrongCount: 0, timeStamp: day(daysAgo) })
  await openErrorBook(page, [
    { word: 'cancel', dict: 'cet4', wrongCount: 9, timeStamp: day(10) },
    { word: 'explosive', dict: 'cet4', wrongCount: 5, timeStamp: day(10) },
    { word: 'numerous', dict: 'cet4', wrongCount: 3, timeStamp: day(10) },
    { word: 'govern', dict: 'cet4', wrongCount: 1, timeStamp: day(10) },
    right('cancel', 9),
    right('cancel', 5),
    right('govern', 9),
    right('govern', 5),
  ])
  const names = () => page.getByRole('button', { name: /的详细记录$/ }).allTextContents()
  await expect.poll(names).toEqual(['explosive', 'numerous', 'cancel', 'govern'])

  const answer = (id: string, word: string, daysAgo: number, isRecalled: boolean, more: { undoes?: string } = {}) => ({
    id,
    word,
    dict: 'cet4',
    timeStamp: day(daysAgo),
    isRecalled,
    askedAs: 'look',
    ...more,
  })
  await addData(page, {
    cards: [
      // Copied right twice, and then forgotten. The second try of that day changes nothing.
      answer('a', 'cancel', 2, false),
      answer('b', 'cancel', 2, true),
      // Never typed again, but remembered on two later days.
      answer('c', 'explosive', 9, true),
      answer('d', 'explosive', 5, true),
      // Remembered twice on one day.
      answer('e', 'numerous', 9, true),
      answer('f', 'numerous', 9, true),
      // Pressed by mistake and taken back.
      answer('g', 'govern', 2, false),
      answer('h', 'govern', 2, false, { undoes: 'g' }),
      // Not a mistake of the typing, so it has no place in the list.
      answer('i', 'abandon', 2, false),
    ],
  })
  await expect.poll(names).toEqual(['cancel', 'numerous', 'explosive', 'govern'])
})

test('the list does not wait for the words that go last, and does not move under the pointer', async ({ page }) => {
  const setSlow = await slowDownRecords(page)
  const day = (daysAgo: number) => Math.floor(Date.now() / 1000) - daysAgo * 86_400
  const cancel = { word: 'cancel', dict: 'cet4' }
  await openErrorBook(page, [
    { ...cancel, wrongCount: 9, timeStamp: day(10) },
    { word: 'explosive', dict: 'cet4', wrongCount: 5, timeStamp: day(10) },
    { ...cancel, wrongCount: 0, timeStamp: day(9) },
    { ...cancel, wrongCount: 0, timeStamp: day(5) },
  ])
  const names = () => page.getByRole('button', { name: /的详细记录$/ }).allTextContents()
  await expect.poll(names).toEqual(['explosive', 'cancel'])

  // Nobody is at the list.
  await page.mouse.move(0, 0)
  await setSlow(true)
  await page.reload()
  await expect.poll(names).toEqual(['cancel', 'explosive'])
  await setSlow(false)
  await expect.poll(names).toEqual(['explosive', 'cancel'])

  // The pointer is at the first row, and it may click there at any time.
  await setSlow(true)
  await page.reload()
  await expect.poll(names).toEqual(['cancel', 'explosive'])
  await page.getByRole('listitem').first().hover()
  await setSlow(false)
  await page.waitForTimeout(1000)
  expect(await names()).toEqual(['cancel', 'explosive'])
  await page.mouse.move(0, 0)
  await expect.poll(names).toEqual(['explosive', 'cancel'])
})

test('a click right after the words went last only counts at a row that has not moved', async ({ page }) => {
  const setSlow = await slowDownRecords(page)
  const day = (daysAgo: number) => Math.floor(Date.now() / 1000) - daysAgo * 86_400
  const cancel = { word: 'cancel', dict: 'cet4' }
  await openErrorBook(page, [
    { word: 'explosive', dict: 'cet4', wrongCount: 9, timeStamp: day(10) },
    { ...cancel, wrongCount: 5, timeStamp: day(10) },
    { ...cancel, wrongCount: 0, timeStamp: day(9) },
    { ...cancel, wrongCount: 0, timeStamp: day(5) },
  ])
  const dialog = page.getByRole('dialog')
  // The word that goes last is there already. Only the line above it is new, which moves it down.
  for (const [word, isOpen] of [
    ['cancel', false],
    ['explosive', true],
  ] as const) {
    await page.mouse.move(0, 0)
    await setSlow(true)
    await page.reload()
    await expect(page.getByRole('listitem')).toHaveCount(2)
    await page.evaluate((word) => {
      new MutationObserver((_, observer) => {
        if (!document.querySelector('li[role=presentation]')) return
        observer.disconnect()
        document.querySelector<HTMLElement>(`button[aria-label*=" ${word} "]`)?.click()
        document.body.dataset.clicked = 'true'
      }).observe(document.body, { childList: true, subtree: true })
    }, word)
    await setSlow(false)
    await expect(page.locator('body[data-clicked]')).toBeAttached()
    if (isOpen) await expect(dialog).toContainText(word)
    else {
      await page.waitForTimeout(500)
      await expect(dialog).toBeHidden()
      // A moment later, it counts there too.
      await page.getByRole('button', { name: `${word} 的详细记录` }).click()
      await expect(dialog).toContainText(word)
    }
  }
})

test('splits many mistakes into chapters, and continues after a refresh', async ({ page }) => {
  const words = Array.from(new Set(wordsOf('CET4_T.json'))).slice(40, 65)
  await openErrorBook(
    page,
    words.map((word, i) => ({ word, dict: 'cet4', wrongCount: 100 - i })),
  )
  await startButton(page).click()
  await startTyping(page, words[0])
  await typeWord(page, words[0])
  await typeWord(page, words[1])
  await expect.poll(() => readWord(page)).toBe(words[2])

  await setStorage(page, { currentDict: 'error-book' })
  await page.reload()
  await startTyping(page, words[2])
  for (const word of words.slice(2, 20)) await typeWord(page, word)
  await page.getByRole('button', { name: '下一章' }).click()
  await expect(page.getByRole('button', { name: '第 2 章' })).toBeVisible()
  await expect.poll(() => readWord(page)).toBe(words[20])

  // A new practice starts over.
  await page.getByRole('link', { name: '查看错题本' }).click()
  await page.getByRole('button', { name: '重新开始' }).click()
  await expect(page.getByRole('button', { name: '第 1 章', exact: true })).toBeVisible()
  await expect.poll(() => readWord(page)).toBe(words[0])
})

test('keeps the languages apart', async ({ page }) => {
  const [japanese] = wordsOf('Japanesebasicword.json')
  await openErrorBook(page, [
    { word: japanese, dict: 'japanese001', wrongCount: 5 },
    { word: 'cancel', dict: 'cet4', wrongCount: 1 },
  ])
  // The language of the current dictionary comes first.
  await expect(page.getByRole('radio', { name: '英语' })).toBeChecked()
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await expect(page.getByRole('listitem')).toContainText('cancel')

  await page.getByRole('radio', { name: '日语（罗马音）' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await startButton(page).click()
  await startTyping(page, japanese)
  await typeWord(page, japanese)
  await expect(page.getByRole('button', { name: '返回错题本' })).toBeVisible()
})

test.describe('a narrow phone', () => {
  test.use({ ...PHONE_OPTIONS, viewport: { width: 320, height: 640 } })

  test('every language is in sight', async ({ page }) => {
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true })
    const dicts = ['cet4', 'japanese001', 'javaString', 'indonesian_highFrequency_3043', 'kazakh_basic_3000_arabic_hapin']
    await openErrorBook(
      page,
      dicts.map((dict) => ({ word: 'cancel', dict, wrongCount: 1 })),
    )
    // The names are longer in English.
    await page.evaluate(() => localStorage.setItem('interfaceLanguage', 'en'))
    await page.reload()
    const tabs = page.getByRole('radio')
    await expect(tabs.first()).toHaveText('English')
    expect(await tabs.count()).toBeGreaterThan(3)
    for (const tab of await tabs.all()) await expect(tab).toBeInViewport({ ratio: 0.99 })
  })
})

test('offers no practice without a word to practice', async ({ page }) => {
  await page.goto('/error-book')
  await expect(page.getByText('还没有错词')).toBeVisible()
  await expect(startButton(page)).toBeHidden()

  await openErrorBook(page, [{ word: 'ghost', dict: 'removed-dictionary', wrongCount: 1 }])
  await expect(startButton(page)).toBeDisabled()
})

test('a word that its dictionary no longer has says so, and one with a new name keeps its records', async ({ page }) => {
  await openErrorBook(page, [
    { word: 'Array.observe()', dict: 'jsArray', wrongCount: 2 },
    { word: 'trimRight()', dict: 'jsString', wrongCount: 1 },
  ])
  const removed = page.getByRole('listitem').filter({ hasText: 'Array.observe()' })
  await expect(removed).toContainText('词典里已经没有这个词')
  await expect(page.getByRole('listitem').filter({ hasText: 'trimEnd()' })).toContainText('只去掉末尾的空白')
  await removed.getByRole('button').first().click()
  await expect(page.getByRole('dialog')).toContainText('词典里已经没有这个词')
})

test('says so when the browser does not let the page read the mistakes', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('blocked', 'SecurityError')
    }
  })
  await page.goto('/error-book')
  await expect(page.getByText('无法读取错题本')).toBeVisible()
  await expect(page.getByText('检查浏览器是否允许本站存储数据')).toBeVisible()
})

test('says so when a word can not be deleted, and keeps it', async ({ page }) => {
  await openErrorBook(page, [{ word: 'cancel', dict: 'cet4', wrongCount: 1 }])
  await page.evaluate(() => {
    IDBObjectStore.prototype.delete = () => {
      throw new DOMException('denied', 'UnknownError')
    }
  })
  await page.getByRole('button', { name: /^删除.*cancel/ }).click()
  await expect(page.getByText('没有保存成功')).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await expect(page.getByRole('button', { name: '撤销' })).toHaveCount(0)
})

test('stays on the page when a dictionary fails to load, and can try again', async ({ page }) => {
  await openErrorBook(page, [{ word: 'cancel', dict: 'cet4', wrongCount: 1 }])
  await page.route('**/dicts/CET4_T.json', (route) => route.abort())
  await startButton(page).click()
  await expect(page.getByRole('alert')).toContainText('词典加载失败')
  await expect(page).toHaveURL(/error-book/)

  await page.unroute('**/dicts/CET4_T.json')
  await startButton(page).click()
  await expect(page.getByRole('link', { name: '错题本', exact: true })).toBeVisible()
})

test('leaving while the words load cancels the practice', async ({ page }) => {
  await openErrorBook(page, [{ word: 'numerous', dict: 'cet6', wrongCount: 1 }])
  await page.route('**/dicts/CET6_T.json', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    await route.continue()
  })
  const loaded = page.waitForResponse('**/dicts/CET6_T.json')
  await startButton(page).click()
  await expect(page.getByRole('button', { name: '准备中…' })).toBeDisabled()
  await page.keyboard.press('Escape')
  await loaded
  await page.waitForTimeout(300)
  await expect(page.getByRole('link', { name: 'CET-4' })).toBeVisible()
  await expect.poll(() => readWord(page)).toBe('cancel')
})

test('goes back to the chapter from before a review, also after the word book', async ({ page }) => {
  await setStorage(page, {
    currentChapter: -1,
    reviewModeInfo: { isReviewMode: true, returnTo: { dictId: 'cet6', chapter: 4 } },
  })
  await openErrorBook(page, [{ word: 'cancel', dict: 'cet4', wrongCount: 1 }])
  await startButton(page).click()
  await startTyping(page, 'cancel')
  await page.keyboard.press('Control+b')
  await expect(page.getByRole('button', { name: '移出生词本' })).toBeVisible()

  await page.getByRole('link', { name: '查看生词本' }).click()
  await startButton(page).click()
  await expect(page.getByRole('link', { name: '生词本', exact: true })).toBeVisible()
  await page.getByRole('link', { name: '查看错题本' }).click()
  await page.getByRole('button', { name: '回到 CET-6 第 5 章' }).click()
  await expect(page.getByRole('link', { name: 'CET-6' })).toBeVisible()
  await expect(page.getByRole('button', { name: '第 5 章' })).toBeVisible()
})

test('the details of a word read it aloud with the hotkey', async ({ page }) => {
  await openErrorBook(page, [{ word: 'cancel', dict: 'cet4', wrongCount: 1 }])
  await page.getByRole('listitem').first().getByText('cancel').click()
  await expect(page.getByRole('dialog').getByRole('button', { name: '播放发音' })).toBeVisible()
  const readPlayed = () => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays ?? [])
  const before = await readPlayed()
  await page.keyboard.press('Control+j')
  await expect.poll(readPlayed).toEqual([...before, 'cancel'])
})

test('a Japanese word is read as it is written, and by its romaji when the service does not have that', async ({ page }) => {
  await page.route(
    (url) => url.searchParams.get('audio') === 'テープ',
    (route) => route.fulfill({ status: 500 }),
  )
  await openErrorBook(page, [
    { word: 'teepu', dict: 'japanese002', wrongCount: 2 },
    { word: 'kinyoubi', dict: 'japanese002', wrongCount: 1 },
  ])
  await expect(page.getByText('Friday')).toBeVisible()
  await expect(page.getByText('tape')).toBeVisible()
  const readPlayed = () => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays ?? [])
  await page.getByRole('button', { name: '播放 金曜日 的发音' }).click()
  await expect.poll(readPlayed).toEqual(['きんようび'])
  await page.getByRole('button', { name: '播放 テープ 的发音' }).click()
  await expect.poll(readPlayed).toEqual(['きんようび', 'テープ', 'てえぷ'])
})

test('a word that the service does not have is read with the sound of this site', async ({ page }) => {
  const own: string[] = []
  await page.route(
    (url) => url.searchParams.get('audio') === 'olá',
    (route) => route.fulfill({ status: 500 }),
  )
  await page.route('**/sounds/pt/*', (route) => {
    own.push(route.request().url().split('/').pop() ?? '')
    return route.fulfill({ path: 'public/sounds/correct.wav', contentType: 'audio/wav' })
  })
  await openErrorBook(page, [{ word: 'olá', dict: 'portuguese-basic', wrongCount: 1 }])
  await page.getByRole('button', { name: '播放 olá 的发音' }).click()
  await expect.poll(() => own).toContain('ol_69.mp3')
})

test.describe('words of Brazil and of Portugal together', () => {
  const BRAZIL = { word: 'o ônibus', dict: 'portuguese-brazil', wrongCount: 3 }
  const PORTUGAL = { word: 'olá', dict: 'portuguese-basic', wrongCount: 1 }

  /** The sounds of the two words that the page asks for, in their order. */
  async function listenToAccents(page: Page) {
    const sounds: string[] = []
    const answer = { path: 'public/sounds/correct.wav', contentType: 'audio/wav' }
    await page.route('https://dict.youdao.com/**', (route) => {
      const { searchParams } = new URL(route.request().url())
      const word = searchParams.get('audio')
      if (word === BRAZIL.word || word === PORTUGAL.word) sounds.push(`${word} ${searchParams.get('le')}`)
      return route.fulfill(answer)
    })
    await page.route('**/sounds/pt-br/*', (route) => {
      sounds.push(route.request().url().includes('nibus') ? `${BRAZIL.word} pt-br` : 'another word pt-br')
      return route.fulfill(answer)
    })
    return sounds
  }

  for (const isPhone of [false, true]) {
    test.describe(isPhone ? 'on a phone' : 'on a computer', () => {
      if (isPhone) test.use(PHONE_OPTIONS)

      test('are each practiced in their own accent', async ({ page }) => {
        if (isPhone) await emulatePhone(page)
        const sounds = await listenToAccents(page)
        await openErrorBook(page, [BRAZIL, PORTUGAL])
        sounds.length = 0
        await startButton(page).click()
        await expect(page).toHaveURL(/\/$/)
        if (isPhone) {
          await getKey(page, 'o').tap()
        } else {
          await expect(page.getByText('按任意键').first()).toBeVisible()
          await page.keyboard.press('Enter')
        }
        // The second one is loaded ahead.
        await expect.poll(() => [...new Set(sounds)]).toEqual([`${BRAZIL.word} pt-br`, `${PORTUGAL.word} pt`])
      })
    })
  }

  /** As someone who has typed both words before. */
  async function openWithRecords(page: Page, words: { word: string; dict: string }[], currentDict: string) {
    await page.goto('/error-book')
    await expect(page.getByText('还没有错词')).toBeVisible()
    const now = Math.floor(Date.now() / 1000)
    await addData(page, {
      wordRecords: words.flatMap(({ word, dict }) => [
        wordRecord(word, now - 40 * DAY, { dict }),
        wordRecord(word, now - 30 * DAY, { dict, dictation: 'hideAll' }),
      ]),
    })
    await setStorage(page, { currentDict, autoReview: { isOpen: true, isTipDue: false }, hasSeenReviewIntro: true })
    await page.goto('/')
  }

  test('are each read in their own accent in the review of today', async ({ page }) => {
    const sounds = await listenToAccents(page)
    await openWithRecords(page, [BRAZIL, PORTUGAL], 'portuguese-travel')
    await page.getByRole('button', { name: '今日复习 2 词' }).click()
    await expect(page.getByText('按任意键').first()).toBeVisible()
    await page.keyboard.press('Enter')
    await expect.poll(() => [...new Set(sounds)].sort()).toEqual([`${BRAZIL.word} pt-br`, `${PORTUGAL.word} pt`])
  })

  const CHAPTER = ['mapa', 'livro', 'banco', 'porta']

  for (const [currentDict, file, other, sound] of [
    ['portuguese-basic', 'Portuguese_Basic', BRAZIL, 'o ônibus pt-br'],
    ['portuguese-brazil', 'Portuguese_Brazil', PORTUGAL, 'olá pt'],
  ] as const) {
    test(`are each read in their own accent in the review after a chapter of ${currentDict}`, async ({ page }) => {
      const sounds = await listenToAccents(page)
      await page.route(`**/dicts/${file}.json`, (route) => route.fulfill({ json: CHAPTER.map((name) => ({ name, trans: [name] })) }))
      await openWithRecords(page, [other], currentDict)
      await startTyping(page, CHAPTER[0])
      for (const word of CHAPTER) await typeWord(page, word)
      await expect.poll(() => [...new Set(sounds)].filter((sound) => !sound.startsWith('another'))).toEqual([sound])
    })
  }

  for (const currentDict of ['portuguese-brazil', 'portuguese-basic', 'cet4']) {
    test(`are each read in their own accent in the details, while ${currentDict} is practiced`, async ({ page }) => {
      const sounds = await listenToAccents(page)
      await setStorage(page, { currentDict })
      await openErrorBook(page, [BRAZIL, PORTUGAL])
      for (const [{ word }, sound] of [
        [BRAZIL, 'o ônibus pt-br'],
        [PORTUGAL, 'olá pt'],
      ] as const) {
        sounds.length = 0
        await page
          .getByRole('listitem')
          .filter({ hasText: word })
          .getByRole('button', { name: `查看 ${word} 的详细记录` })
          .click()
        const dialog = page.getByRole('dialog')
        await dialog.getByRole('button', { name: '播放发音' }).click()
        await expect.poll(() => [...new Set(sounds)]).toEqual([sound])
        await page.keyboard.press('Escape')
        await expect(dialog).toBeHidden()
      }
    })
  }
})
