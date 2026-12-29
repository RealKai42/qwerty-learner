import { closeData, openData, readData, rowsOf, saveBackup } from './backup-helpers'
import { type Page, expect, readWord, test } from './setup'
import { readFileSync } from 'node:fs'

// People do things in an order that nobody has thought of. These users do anything in any order, while the test keeps its own books.
// In the end, the database has to agree with them on every word. Each number always gives the same user, so a failure can be repeated.
const USERS = process.env.USERS ? process.env.USERS.split(',').map(Number) : [1, 3, 8]
const STEPS = 45

const names: string[] = JSON.parse(readFileSync('public/dicts/CET4_T.json', 'utf-8')).map(({ name }: { name: string }) => name)
const LENGTH = 20
/** Three short chapters would hide a mix-up of two of them, and more would hardly ever be finished. */
const CHAPTERS = 3
const wordsOf = (chapter: number) => names.slice(chapter * LENGTH, (chapter + 1) * LENGTH)

/** Mulberry32. */
function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32
  }
}

/** A slow disk, which confirms everything up to `limit` milliseconds late. */
function slowDatabase(limit: number) {
  const property = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, 'oncomplete')
  if (!property?.set) return
  const { set } = property
  let count = 0
  Object.defineProperty(IDBTransaction.prototype, 'oncomplete', {
    ...property,
    set(this: IDBTransaction, handler: ((event: Event) => void) | null) {
      count += 1
      const delay = (count * 137) % limit
      set.call(this, handler && ((event: Event) => setTimeout(() => handler.call(this, event), delay)))
    },
  })
}

const rightLetters = (page: Page) => page.locator('span.font-mono[class*="text-green"]').count()
const practiceLink = (page: Page) => page.getByRole('navigation', { name: '练习内容' }).getByRole('link', { name: '单词' })
const nextChapter = (page: Page) => page.getByRole('button', { name: '下一章' })
const chapterButton = (page: Page) => page.locator('header').getByRole('button', { name: /^第 \d+ 章$/ })

for (const seed of USERS) {
  // Every other user has a slow computer.
  const isSlow = seed % 2 === 0

  test(`user ${seed}${isSlow ? ' with a slow disk' : ''} does anything in any order, and every letter and mistake is counted`, async ({
    browser,
  }) => {
    test.setTimeout(240_000)
    const random = createRandom(seed)
    const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]

    // The books of the test.
    let chapter = 0
    const indexes = Array<number>(CHAPTERS).fill(0)
    /** Of the word on show. */
    let typed = 0
    let mistakes = 0
    let isPaused = true
    const records: string[] = []
    const finishedChapters: number[] = []
    /** Typed after a chapter, which does not count them as its own. */
    const reviews: string[] = []

    const word = () => wordsOf(chapter)[indexes[chapter]]
    const record = () => {
      records.push(`${chapter} ${word()} ${mistakes}`)
      typed = 0
      mistakes = 0
    }
    /** The word starts over, and what was wrong with it stays. */
    const leaveWord = () => {
      if (mistakes > 0) record()
      typed = 0
      isPaused = true
    }

    const page = await (await browser.newContext()).newPage()
    if (isSlow) await page.addInitScript(slowDatabase, 400)
    await page.goto('/')

    const check = async () => {
      await expect.poll(() => readWord(page)).toBe(word())
      await expect.poll(() => rightLetters(page)).toBe(typed)
    }
    const resume = async () => {
      if (!isPaused) return
      await page.keyboard.press('Enter')
      await expect(page.getByText(/^按任意键/)).toBeHidden()
      isPaused = false
    }
    /** A new user gets the words that were missed again after the chapter. This one remembers none, and copies the answer. */
    const typeReviews = async () => {
      await expect(nextChapter(page).or(page.getByText(/想不起来就/))).toBeVisible()
      while (!(await nextChapter(page).isVisible())) {
        // The first letters after a chapter are taken for its last ones.
        await page.waitForTimeout(500)
        for (let i = 0; i < 2; i += 1) {
          await page.keyboard.press('z')
          await page.waitForTimeout(450)
        }
        await expect.poll(() => readWord(page)).not.toContain('_')
        const name = await readWord(page)
        await page.keyboard.type(name, { delay: 40 })
        reviews.push(`${name} 2`)
        await expect.poll(async () => (await nextChapter(page).isVisible()) || ((await readWord(page)) ?? '').includes('_')).toBe(true)
      }
    }
    const typeRest = async () => {
      await resume()
      const isLast = indexes[chapter] === LENGTH - 1
      await page.keyboard.type(word().slice(typed), { delay: 40 })
      record()
      if (!isLast) {
        indexes[chapter] += 1
        return
      }
      await typeReviews()
      await expect(nextChapter(page)).toBeVisible()
      finishedChapters.push(chapter)
      indexes[chapter] = 0
      if (chapter === CHAPTERS - 1) {
        await page.getByRole('button', { name: '重复本章' }).click()
      } else {
        await page.keyboard.press('Enter')
        chapter += 1
      }
      await expect(nextChapter(page)).toBeHidden()
      // The results lead straight into the practice.
      isPaused = false
    }

    const actions: Record<string, () => Promise<void>> = {
      'type words': async () => {
        const count = 1 + Math.floor(random() * 5)
        for (let i = 0; i < count; i += 1) {
          await typeRest()
          await check()
        }
      },
      'type a part of a word': async () => {
        await resume()
        const end = Math.min(typed + 1 + Math.floor(random() * 3), word().length - 1)
        await page.keyboard.type(word().slice(typed, end), { delay: 40 })
        typed = Math.max(typed, end)
      },
      'make a mistake': async () => {
        await resume()
        await page.keyboard.press(word()[typed].toLowerCase() === 'z' ? 'x' : 'z')
        typed = 0
        mistakes += 1
        // The word is cleared after the user has seen the mistake.
        await page.waitForTimeout(450)
      },
      'go to another window': async () => {
        await resume()
        await page.evaluate(() => window.dispatchEvent(new Event('blur')))
        await expect(page.getByText(/^按任意键/)).toBeVisible()
        isPaused = true
      },
      'refresh the page': async () => {
        leaveWord()
        await page.reload()
      },
      'look at another page': async () => {
        leaveWord()
        const link = pick(['查看错题本', '查看生词本', '查看数据统计'])
        await page.getByRole('link', { name: link }).click()
        await expect(page).not.toHaveURL(/4173\/$/)
        // These keys belong to no word.
        await page.keyboard.type('abc')
        if (random() < 0.5) await page.goBack()
        else await practiceLink(page).click()
      },
      'choose a chapter': async () => {
        const next = Math.floor(random() * CHAPTERS)
        await chapterButton(page).click()
        await page.getByRole('option', { name: `第 ${next + 1} 章`, exact: true }).click()
        await expect(page.getByRole('listbox')).toHaveCount(0)
        if (next === chapter) return
        leaveWord()
        // The practice goes on by itself, as before the change.
        chapter = next
        await expect(page.locator('header').getByRole('button', { name: `第 ${next + 1} 章` })).toBeVisible()
      },
      'open the settings': async () => {
        await openData(page)
        await page.keyboard.type('abc')
        await closeData(page)
      },
    }

    const steps = Object.keys(actions)
    await check()
    for (let i = 0; i < STEPS; i += 1) {
      // Mostly people type.
      const name = random() < 0.4 ? 'type words' : pick(steps)
      await test.step(`${i + 1}. ${name}`, async () => {
        await actions[name]()
        await check()
        // A paused practice says so. It can go on by itself after a dialog or a change of the chapter.
        isPaused = await page.getByText(/^按任意键/).isVisible()
      })
    }
    leaveWord()
    await page.reload()
    await expect(page.getByText(/^按任意键/)).toBeVisible()

    const data = await readData(page)
    const { chapterRecords } = data
    const wordRecords = data.wordRecords.filter(({ chapter }) => chapter !== -1)
    const reviewRecords = data.wordRecords.filter(({ chapter }) => chapter === -1)
    expect(reviewRecords.map(({ word, wrongCount }) => `${word} ${wrongCount}`)).toEqual(reviews)
    expect(wordRecords.map(({ chapter, word, wrongCount }) => `${chapter} ${word} ${wrongCount}`)).toEqual(records)
    expect(chapterRecords.map(({ chapter }) => chapter)).toEqual(finishedChapters)
    const byId = new Map(wordRecords.map((row) => [row.id, row]))
    for (const { chapter, wordRecordIds } of chapterRecords) {
      const own = (wordRecordIds as number[]).map((id) => byId.get(id))
      expect(own.filter((row) => row?.chapter !== chapter)).toEqual([])
      // When a word is still being saved while the user leaves for another chapter, its chapter does not learn its number. The record
      // of the word itself is there, and nothing on the pages needs the number.
      if (!isSlow) expect([...new Set(own.map((row) => row?.word))].sort()).toEqual([...wordsOf(Number(chapter))].sort())
    }

    // What the user can save is all of it.
    await openData(page)
    const backup = await saveBackup(page)
    expect(rowsOf(backup, 'wordRecords')).toHaveLength(records.length + reviews.length)
  })
}
