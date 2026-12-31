import { DAY, START, entry, merge, openData, openDevice, saveBackup, wordRecord, writeData } from './backup-helpers'
import { PHONE_OPTIONS, emulatePhone, phoneResults, readPhoneWord, setBefore, touchKeys, typePhoneWord } from './phone-helpers'
import { type Page, expect, openOldReview, readWord, showMistakes, test } from './setup'
import { readFileSync } from 'node:fs'

const WORDS: string[] = JSON.parse(readFileSync('public/dicts/CET4_T.json', 'utf-8')).map(({ name }: { name: string }) => name)
const LAST_CHAPTER = Math.ceil(WORDS.length / 20) - 1

const read = (page: Page, key: string) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), key)

/** Closes the page and opens it again. The fixture sets the first chapter on every load, so this keeps what the page has left. */
async function reopen(page: Page, path = '/') {
  const keys = ['currentDict', 'currentChapter', 'wordDictationConfig']
  const values = await page.evaluate((keys) => keys.map((key) => [key, localStorage.getItem(key)]), keys)
  await page.addInitScript((values) => values.forEach(([key, value]) => key && value && localStorage.setItem(key, value)), values)
  await page.goto(path)
}

/** Opens a chapter at its last word, as if the others were typed before. */
async function openAtEnd(page: Page, chapter: number, storage: Record<string, unknown> = {}) {
  const words = WORDS.slice(chapter * 20, chapter * 20 + 20)
  await page.addInitScript((chapter) => localStorage.setItem('currentChapter', String(chapter)), chapter)
  await setBefore(page, {
    chapterProgress: { dictId: 'cet4', chapter, index: words.length - 1, order: words.map((_, index) => index) },
    ...storage,
  })
  await page.goto('/')
  return words[words.length - 1]
}

async function start(page: Page) {
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
}

async function typeWord(page: Page, word: string, isHidden = false) {
  await expect.poll(() => readWord(page)).toBe(isHidden ? '_'.repeat(word.length) : word)
  await page.keyboard.type(word, { delay: 30 })
}

/** Types the last word of a chapter. The results are saved a moment after they are on show. */
async function finish(page: Page, word: string, isHidden?: boolean) {
  await start(page)
  await typeWord(page, word, isHidden)
  await expect(results(page)).toBeVisible()
  await expect.poll(() => read(page, 'finishedChapter')).not.toBeNull()
}

const results = (page: Page) => page.getByRole('region', { name: '练习结果' })
const chapterButton = (page: Page, number: number) => page.locator('header').getByRole('button', { name: `第 ${number} 章`, exact: true })
const message = (page: Page) => page.getByText('第 1 章打完了，接着第 2 章')

test('after a chapter that was typed to its end, the next visit opens the next one', async ({ page }) => {
  await page.goto('/')
  await start(page)
  for (const word of WORDS.slice(0, 20)) await typeWord(page, word)
  await expect(results(page)).toBeVisible()
  // As long as the results are on show, their buttons are for this chapter.
  expect(await read(page, 'currentChapter')).toBe(0)

  await reopen(page)
  await expect(message(page)).toBeVisible()
  await expect(chapterButton(page, 2)).toBeVisible()
  await expect.poll(() => readWord(page)).toBe(WORDS[20])

  // Without a key, it is still the second one, and there is nothing new to say.
  await reopen(page)
  await expect(chapterButton(page, 2)).toBeVisible()
  await expect.poll(() => readWord(page)).toBe(WORDS[20])
  await expect(message(page)).toBeHidden()
})

test('the message goes back to the finished chapter, which then stays', async ({ page }) => {
  await finish(page, await openAtEnd(page, 0))
  await reopen(page)
  await page.getByRole('button', { name: '回第 1 章' }).click()
  await expect(chapterButton(page, 1)).toBeVisible()
  await expect(message(page)).toBeHidden()
  await expect.poll(() => readWord(page)).toBe(WORDS[0])

  await reopen(page)
  await expect(chapterButton(page, 1)).toBeVisible()
  await expect.poll(() => readWord(page)).toBe(WORDS[0])
})

test('a chapter that is typed once more from the results goes on where it is left', async ({ page }) => {
  await finish(page, await openAtEnd(page, 0))
  await page.getByRole('button', { name: '重复本章' }).click()
  await expect.poll(() => readWord(page)).toBe(WORDS[0])
  await reopen(page)
  await expect(chapterButton(page, 1)).toBeVisible()
  await start(page)
  await typeWord(page, WORDS[0])
  await expect.poll(() => readWord(page)).toBe(WORDS[1])
  await reopen(page)
  await expect(chapterButton(page, 1)).toBeVisible()
  await expect.poll(() => readWord(page)).toBe(WORDS[1])
})

test('the next chapter goes on at the word where the user has left it', async ({ page, context }) => {
  const order = Array.from({ length: 20 }, (_, index) => index)
  const progress = { dictId: 'cet4', chapter: 1, index: 3, order, chapterLength: 20 }
  await finish(page, await openAtEnd(page, 0, { chapterPlaces: { 'cet4/1': { progress, leftAt: Date.now() } } }))

  // The page asks the database about the place. With many records, the answer comes late.
  const other = await context.newPage()
  await other.goto('/friend-links')
  await other.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const store = open.result.transaction('chapterRecords', 'readwrite').objectStore('chapterRecords')
          const end = performance.now() + 1500
          const hold = () => {
            store.count().onsuccess = () => {
              if (performance.now() < end) hold()
              else open.result.close()
              resolve()
            }
          }
          hold()
        }
      }),
  )
  await reopen(page)
  await expect(message(page)).toBeVisible()
  await expect.poll(() => readWord(page)).toBe(WORDS[23])
})

test('a finished chapter that an older version has begun again goes on there', async ({ page }) => {
  const order = Array.from({ length: 20 }, (_, index) => index)
  await setBefore(page, {
    finishedChapter: { dictId: 'cet4', chapter: 0 },
    chapterProgress: { dictId: 'cet4', chapter: 0, index: 5, order, chapterLength: 20 },
  })
  await page.goto('/')
  await expect(chapterButton(page, 1)).toBeVisible()
  await expect.poll(() => readWord(page)).toBe(WORDS[5])
})

test('after the last chapter it stays there, and says so', async ({ page }) => {
  await finish(page, await openAtEnd(page, LAST_CHAPTER))
  for (let visit = 0; visit < 2; visit += 1) {
    await reopen(page)
    await expect(page.getByText('最后一章打完了，可以再打一遍，或换一本词典')).toBeVisible()
    await expect(chapterButton(page, LAST_CHAPTER + 1)).toBeVisible()
    await expect.poll(() => readWord(page)).toBe(WORDS[LAST_CHAPTER * 20])
  }
})

test('a page of the site that takes the place of the results leads back to the next chapter', async ({ page }) => {
  await finish(page, await openAtEnd(page, 0))
  await page.goto('/gallery')
  await expect(page.getByRole('heading', { name: '词库' }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'CET-4 第 2 章' })).toBeVisible()
})

test('a second tab leaves the results in the first one alone', async ({ page, context }) => {
  await finish(page, await openAtEnd(page, 0))
  const second = await context.newPage()
  await second.goto('/')
  await expect.poll(() => readWord(second)).not.toBe('')
  expect(await read(second, 'currentChapter')).toBe(0)
  await second.close()

  await expect(results(page)).toBeVisible()
  await page.getByRole('button', { name: '下一章' }).click()
  await expect(chapterButton(page, 2)).toBeVisible()
  await expect(message(page)).toBeHidden()
})

test('a dictation from the results is only for its chapter', async ({ page }) => {
  await finish(page, await openAtEnd(page, 0, { wordDictationConfig: { isOpen: true, type: 'hideAll', openBy: 'auto' } }), true)
  await reopen(page)
  await expect(chapterButton(page, 2)).toBeVisible()
  await expect.poll(() => readWord(page)).toBe(WORDS[20])
})

test('after the words of the word book, the next visit goes back to the dictionary', async ({ page }) => {
  await setBefore(page, {
    wordBookPractice: { words: [entry('remote')], previous: { dictId: 'cet4', chapter: 4, progress: null, name: 'CET-4 第 5 章' } },
  })
  await page.addInitScript(() => localStorage.setItem('currentDict', '"word-book"'))
  await page.goto('/')
  await finish(page, 'remote')
  await reopen(page)
  await expect(page.getByText('生词本做完了，接着 CET-4 第 5 章')).toBeVisible()
  await expect(chapterButton(page, 5)).toBeVisible()
  await expect.poll(() => readWord(page)).toBe(WORDS[80])
})

test('after a review of the mistakes, the next visit goes back to the chapter from before', async ({ page }) => {
  await showMistakes(page)
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe(WORDS[0])
  await writeData(page, { wordRecords: [wordRecord('remote', START, { id: 1, wrongCount: 2 })] })
  await page.goto('/gallery')
  await page
    .getByRole('button', { name: /^CET-4 四级/ })
    .first()
    .click()
  await page.getByRole('radio', { name: '错题复习' }).click()
  await page.getByRole('button', { name: '开始复习' }).click()
  await start(page)
  await typeWord(page, 'remote')
  await expect(results(page)).toBeVisible()
  await expect.poll(async () => (await read(page, 'reviewModeInfo')).reviewRecord.isFinished).toBe(true)

  await reopen(page)
  await expect(page.getByText('错题复习做完了，接着 CET-4 第 1 章')).toBeVisible()
  await expect(chapterButton(page, 1)).toBeVisible()
  await expect.poll(() => readWord(page)).toBe(WORDS[0])
})

test('after a finished chapter and a daily review, the next visit opens the chapter after it', async ({ page }) => {
  await finish(page, await openAtEnd(page, 0, { hasSeenReviewIntro: true }))
  await writeData(page, { wordRecords: [wordRecord('remote', START + 57 * DAY, { id: 100 })] })
  await reopen(page)
  await expect(chapterButton(page, 2)).toBeVisible()
  await openOldReview(page, [{ name: 'remote', trans: ['遥远的'], dict: 'cet4' }], 1)
  await start(page)
  await typeWord(page, 'remote', true)
  await expect(results(page)).toBeVisible()
  await expect.poll(async () => (await read(page, 'finishedChapter')).dictId).toBe('daily-review')

  await reopen(page)
  await expect(page.getByText('今日复习做完了，接着 CET-4 第 2 章')).toBeVisible()
  await expect.poll(() => readWord(page)).toBe(WORDS[20])
})

test('a backup from after a finished chapter opens the next one on another device', async ({ page, context, browser }) => {
  await finish(page, await openAtEnd(page, 0))
  // The results cover the settings, but not in another tab.
  const second = await context.newPage()
  await second.goto('/')
  await openData(second)
  const backup = await saveBackup(second)

  const other = await openDevice(browser)
  await openData(other)
  await merge(other, backup)
  await other.goto('/')
  await expect(chapterButton(other, 2)).toBeVisible()
})

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)

  test('the next visit opens the next chapter, says so, and has a way back', async ({ page }) => {
    await emulatePhone(page)
    await setBefore(page, {
      hasStartedOnPhone: true,
      chapterProgress: { dictId: 'cet4', chapter: 0, index: 19, order: Array.from({ length: 20 }, (_, index) => index) },
    })
    await page.goto('/')
    await typePhoneWord(page, WORDS[19])
    await expect(phoneResults(page)).toBeVisible()
    await expect.poll(() => read(page, 'finishedChapter')).not.toBeNull()

    await reopen(page)
    await expect(message(page)).toBeVisible()
    await expect.poll(() => readPhoneWord(page)).toBe(WORDS[20])
    await page.getByRole('button', { name: '回第 1 章' }).tap()
    await expect.poll(() => readPhoneWord(page)).toBe(WORDS[0])
    await expect(message(page)).toBeHidden()
    // The keyboard is ready without another touch.
    await touchKeys(page, WORDS[0])
    await expect.poll(() => readPhoneWord(page)).toBe(WORDS[1])
  })
})
