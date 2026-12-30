import { type Page, expect, readWord, test } from './setup'
import { readFileSync } from 'node:fs'

// English words are reviewed on cards, see memorize.spec.ts. The other languages have this review. Here, a dictionary for programmers
// has the words of CET-4.
const DICT = 'coder'
const DICT_NAME = '程序员常用词'

const cet4Words: { name: string }[] = JSON.parse(readFileSync('public/dicts/CET4_T.json', 'utf-8'))

type PracticeRecord = {
  word: string
  daysAgo: number
  wrongCount?: number
  dict?: string
  recall?: { dictation: string; firstKeyTime: number }
}

/** Opens the practice page with these practice records, oldest first. */
async function openWithRecords(page: Page, records: PracticeRecord[], storage: Record<string, unknown> = {}, dictId = DICT) {
  await page.route('**/dicts/it-words.json', (route) => route.fulfill({ json: cet4Words }))
  // The fixture chooses CET-4 on every load.
  await page.addInitScript((dictId) => {
    if (localStorage.getItem('currentDict') === '"cet4"') localStorage.setItem('currentDict', JSON.stringify(dictId))
  }, dictId)
  await page.addInitScript((storage) => {
    Object.entries({ hasSeenReviewIntro: true, ...storage }).forEach(([key, value]) => {
      // The fixture sets some keys on every load. These are only the state from before the first visit.
      if (!sessionStorage.getItem(`set-${key}`)) localStorage.setItem(key, JSON.stringify(value))
      sessionStorage.setItem(`set-${key}`, 'true')
    })
  }, storage)
  // This visit creates the database.
  await page.goto('/error-book')
  await expect(page.getByText('还没有错词')).toBeVisible()
  await page.evaluate(
    ({ records, DICT_ID }) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('wordRecords', 'readwrite')
          records.forEach(({ word, daysAgo, wrongCount = 0, dict = DICT_ID, recall }) => {
            const time = new Date()
            time.setDate(time.getDate() - daysAgo)
            transaction.objectStore('wordRecords').add({
              word,
              dict,
              chapter: 0,
              timing: [100],
              mistakes: {},
              wrongCount,
              timeStamp: Math.floor(time.getTime() / 1000),
              ...recall,
            })
          })
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
    { records, DICT_ID: dictId },
  )
  await page.goto('/')
}

const reviewButton = (page: Page, count: number) => page.getByRole('button', { name: `今日复习 ${count} 词` })
const anyReviewButton = (page: Page) => page.getByRole('button', { name: /^今日复习/ })
const result = (page: Page) => page.getByRole('region', { name: '练习结果' })

async function startTyping(page: Page, word: string) {
  await expect.poll(() => readWord(page)).toBe(word)
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
}

async function typeWord(page: Page, word: string) {
  await expect.poll(() => readWord(page)).toBe(word)
  await page.keyboard.type(word, { delay: 40 })
}

/** In dictation the letters are replaced by underscores. */
const hidden = (word: string) => '_'.repeat(word.length)

async function typeHiddenWord(page: Page, word: string) {
  await expect.poll(() => readWord(page)).toBe(hidden(word))
  await page.keyboard.type(word, { delay: 40 })
}

test('the words that are due today are reviewed in dictation, and the chapter goes on after it', async ({ page }) => {
  await openWithRecords(
    page,
    [
      { word: 'explosive', daysAgo: 3 },
      { word: 'cancel', daysAgo: 2, wrongCount: 1 },
      { word: 'remote', daysAgo: 1 },
      // Practiced today, so it is not due before tomorrow.
      { word: 'govern', daysAgo: 0 },
    ],
    { currentChapter: 4 },
  )
  await page.evaluate(() => localStorage.setItem('currentChapter', '4'))
  await reviewButton(page, 3).click()
  await expect(page.getByText('看释义默写')).toBeVisible()

  // A mistake counts more than a day. This one is right now, the next one is looked up, the last one is mistyped.
  await expect.poll(() => readWord(page)).toBe(hidden('cancel'))
  await page.keyboard.press('Enter')
  await typeHiddenWord(page, 'cancel')
  await expect.poll(() => readWord(page)).toBe(hidden('remote'))
  await page.keyboard.down('Tab')
  await expect.poll(() => readWord(page)).toBe('remote')
  await page.keyboard.up('Tab')
  await typeHiddenWord(page, 'remote')
  await expect.poll(() => readWord(page)).toBe(hidden('explosive'))
  await page.keyboard.type('z')
  await page.waitForTimeout(400)
  await typeHiddenWord(page, 'explosive')

  await expect(result(page)).toContainText('2 个明天再来，1 个 2 天后再见')
  await expect(result(page)).toContainText('今天练了 4 词，连续 4 天')
  await expect(page.getByRole('button', { name: '重复本章' })).toBeHidden()

  await page.keyboard.press('Enter')
  await expect(page.getByRole('link', { name: DICT_NAME })).toBeVisible()
  await expect(page.getByRole('button', { name: /^第 \d 章/ })).toBeVisible()
  await expect(anyReviewButton(page)).toBeHidden()
  // The dictation belongs to the review only.
  await expect.poll(() => readWord(page)).toMatch(/^[a-z]+$/)
})

test('a word that came to mind late yesterday is back before the ones that came at once', async ({ page }) => {
  const recall = (word: string, firstKeyTime: number) => ({ word, daysAgo: 1, recall: { dictation: 'hideAll', firstKeyTime } })
  await openWithRecords(page, [
    ...['cancel', 'explosive', 'numerous'].map((word) => ({ word, daysAgo: 2 })),
    recall('cancel', 900),
    recall('explosive', 8000),
    // The user was away.
    recall('numerous', 90_000),
  ])
  await expect(reviewButton(page, 1)).toBeVisible()
  await reviewButton(page, 1).click()
  await startTyping(page, hidden('explosive'))
})

test('a review that is left halfway keeps the place in the chapter, and offers its rest', async ({ page }) => {
  await openWithRecords(page, [
    { word: 'remote', daysAgo: 1 },
    { word: 'salary', daysAgo: 1 },
  ])
  await startTyping(page, 'cancel')
  await typeWord(page, 'cancel')
  await expect.poll(() => readWord(page)).toBe('explosive')
  await reviewButton(page, 2).click()
  await expect.poll(() => readWord(page)).toBe(hidden('remote'))
  // The practice was running, so the review can be typed at once.
  await typeHiddenWord(page, 'remote')
  await expect.poll(() => readWord(page)).toBe(hidden('salary'))

  await page.getByRole('button', { name: `回到 ${DICT_NAME} 第 1 章` }).click()
  await expect.poll(() => readWord(page)).toBe('explosive')
  await reviewButton(page, 1).click()
  await expect.poll(() => readWord(page)).toBe(hidden('salary'))
})

test('a review whose dictionary loads slowly does not open after the user has left', async ({ page }) => {
  let release: () => void = () => undefined
  const isReleased = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/dicts/Modern_Dev_CLI.json', async (route) => {
    await isReleased
    await route.fallback()
  })
  await openWithRecords(page, [{ word: 'numerous', daysAgo: 1, dict: 'modern-dev-cli' }])
  const requested = page.waitForRequest('**/dicts/Modern_Dev_CLI.json')
  await reviewButton(page, 1).click()
  await requested
  await page.getByRole('link', { name: DICT_NAME }).click()
  await expect(page).toHaveURL(/\/gallery/)
  const loaded = page.waitForResponse('**/dicts/Modern_Dev_CLI.json')
  release()
  await loaded
  await page.waitForTimeout(500)
  await expect(page).toHaveURL(/\/gallery/)
})

test('a review has at most 20 words, and more on request', async ({ page }) => {
  const words = 'cancel explosive numerous govern analyse discourage resemble remote salary pollution'
    .concat(' pretend kettle wreck drunk calculate persistent sake conceal audience meanwhile surgery lens')
    .split(' ')
  await openWithRecords(
    page,
    words.map((word) => ({ word, daysAgo: 2 })),
    { dailyReviewConfig: { isDictation: false } },
  )
  await reviewButton(page, 20).click()
  await expect(page.getByRole('link', { name: '今日复习' })).toBeVisible()
  await startTyping(page, 'cancel')
  for (const word of words.slice(0, 20)) await typeWord(page, word)
  await expect(result(page)).toContainText('20 个 2 天后再见')
  await page.getByRole('button', { name: '再复习 2 词' }).click()
  await typeWord(page, 'surgery')
  await typeWord(page, 'lens')
  await expect(result(page)).toContainText('2 个 2 天后再见')
  await expect(page.getByRole('button', { name: /^再复习/ })).toBeHidden()
})

test('known words and words that left their dictionary are not reviewed', async ({ page }) => {
  await openWithRecords(page, [
    { word: 'notaword', daysAgo: 1, wrongCount: 5 },
    { word: 'kettle', daysAgo: 1, dict: 'modern-dev-cli' },
    { word: 'salary', daysAgo: 1 },
  ])
  await reviewButton(page, 3).click()
  // "kettle" is not in the other dictionary.
  await expect.poll(() => readWord(page)).toBe(hidden('salary'))
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('button', { name: `继续 ${DICT_NAME} 第 1 章` })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await expect(anyReviewButton(page)).toBeHidden()
})

test('turning the dictation off in a review lasts, and does not change the chapters', async ({ page }) => {
  await openWithRecords(page, [{ word: 'remote', daysAgo: 1 }], { wordDictationConfig: { isOpen: true, type: 'hideAll', openBy: 'user' } })
  await page.evaluate(() => localStorage.setItem('wordDictationConfig', '{"isOpen":true,"type":"hideAll","openBy":"user"}'))
  await reviewButton(page, 1).click()
  await expect.poll(() => readWord(page)).toBe(hidden('remote'))
  await page.keyboard.press('Control+v')
  await expect.poll(() => readWord(page)).toBe('remote')
  expect(await page.evaluate(() => localStorage.getItem('dailyReviewConfig'))).toBe('{"isDictation":false,"isTransVisible":true}')
  expect(await page.evaluate(() => localStorage.getItem('wordDictationConfig'))).toContain('"isOpen":true')
})

test('the reviews are explained once', async ({ page }) => {
  await openWithRecords(page, [{ word: 'remote', daysAgo: 1 }], { hasSeenReviewIntro: false })
  const intro = page.getByRole('region', { name: '现在每天可以复习学过的词' })
  await expect(intro).toBeVisible()
  await startTyping(page, 'cancel')
  await expect(intro).toBeHidden()
  await page.reload()
  await expect(reviewButton(page, 1)).toBeVisible()
  await expect(intro).toBeHidden()
})

test('someone without anything to review sees nothing new', async ({ page }) => {
  await page.goto('/')
  await startTyping(page, 'cancel')
  await typeWord(page, 'cancel')
  await page.waitForTimeout(500)
  await expect(anyReviewButton(page)).toBeHidden()
  await expect(page.getByText('现在每天可以复习学过的词')).toBeHidden()
})

for (const language of ['zh', 'en']) {
  test(`nothing in the header overlaps in a narrow window (${language})`, async ({ page }) => {
    const words = Array.from(cet4Words.slice(0, 20), ({ name }) => ({ word: name, daysAgo: 2, wrongCount: 1 }))
    await openWithRecords(page, words, { interfaceLanguage: language }, 'cet4')
    await page.evaluate((language) => localStorage.setItem('interfaceLanguage', language), language)
    await page.reload()
    await expect(page.getByRole('button', { name: /^(今日复习|Review) .*10/ })).toBeVisible()
    // The longer the number, the less space is left.
    await page.getByRole('button', { name: /^(第 1 章|Chapter 1)$/ }).click()
    await page.getByRole('option', { name: /\b100\b/ }).click()
    await expect(page.getByRole('listbox')).toBeHidden()
    for (const width of [640, 660, 700, 767, 768, 800, 820, 900, 1024, 1279, 1280]) {
      await page.setViewportSize({ width, height: 720 })
      const overlaps = await page.evaluate(() => {
        const items = Array.from(document.querySelectorAll('header a, header button'), (item) => ({
          name: item.getAttribute('aria-label') ?? item.textContent,
          ...item.getBoundingClientRect().toJSON(),
        }))
          // The button to start over opens below the header.
          .filter(({ bottom }) => bottom <= 56)
          .sort((a, b) => a.left - b.left)
        return items.slice(1).flatMap((item, i) => (item.left < items[i].right - 0.5 ? [`${items[i].name} / ${item.name}`] : []))
      })
      expect(overlaps, `at ${width}`).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      // The name of the dictionary is the way to the others, and is no use as "C…".
      const name = page.locator('header a[href="/gallery"]').getByText('CET-4', { exact: true })
      if (width >= 1024)
        expect(await name.evaluate((element) => element.scrollWidth - element.clientWidth), `at ${width}`).toBeLessThanOrEqual(0)
    }
  })
}

test('the place in the dictionary is saved when a review starts', async ({ page }) => {
  await openWithRecords(page, [{ word: 'remote', daysAgo: 1 }])
  await startTyping(page, 'cancel')
  await typeWord(page, 'cancel')
  await expect.poll(() => readWord(page)).toBe('explosive')
  await reviewButton(page, 1).click()
  await expect.poll(() => readWord(page)).toBe(hidden('remote'))
  // Versions without the daily review only know this copy of the place.
  const place = await page.evaluate(() => JSON.parse(localStorage.getItem('dictPlaces') ?? '{}').coder)
  expect(place).toMatchObject({ chapter: 0, progress: { index: 1 } })
})

test('a review on a tablet asks for a keyboard, without the hint for hidden words', async ({ page }) => {
  await page.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window)
    window.matchMedia = (query) => matchMedia(query === '(pointer: coarse)' ? 'all' : query)
  })
  await page.setViewportSize({ width: 820, height: 1180 })
  await openWithRecords(page, [{ word: 'explosive', daysAgo: 3 }])
  const notice = page.getByRole('heading', { name: '练习需要键盘', exact: true })
  await expect(notice).toBeVisible()

  // A click of the mouse would count as a computer.
  await reviewButton(page, 1).dispatchEvent('click')
  await expect(anyReviewButton(page)).toHaveCount(0)
  await expect(notice).toBeVisible()
  await expect(page.getByText(/按住 .* 看/)).toHaveCount(0)

  await page.keyboard.press('Enter')
  await expect(notice).toBeHidden()
  await typeHiddenWord(page, 'explosive')
  await expect(result(page)).toBeVisible()
})
