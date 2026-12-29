import type { ChapterRecord, SentenceRecord, Texts, WordRecord } from './analysis-helpers'
import { openWithTexts, round } from './analysis-helpers'
import { ID, dict, words as ownWords, writeDicts } from './custom-dict-helpers'
import type { Page } from './setup'
import { expect, test } from './setup'
import { readFileSync } from 'node:fs'

const cet4: string[] = JSON.parse(readFileSync('public/dicts/CET4_T.json', 'utf-8')).map(({ name }: { name: string }) => name)
const WORDS = cet4.filter((word) => /^[a-z]{6,}$/.test(word)).slice(0, 80)

/** An evening between Christmas and New Year, by the clock of the machine. */
const YEAR_END = new Date(2026, 11, 30, 21)
const daysBefore = (now: Date, year: number, month: number, date: number) =>
  Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(year, month - 1, date)) / 86_400_000)

const view = (page: Page) => page.getByRole('main', { name: /^(2026 年度回顾|2026 in review)$/ })
const picture = (page: Page) => view(page).locator('img')
const button = (page: Page, name: string) => view(page).getByRole('button', { name, exact: true })
const entry = (page: Page) => page.getByRole('link', { name: '2026 年度回顾', exact: true })
const band = (page: Page) => page.getByRole('link', { name: /你的 2026 年度回顾/ })
const donation = (page: Page) => page.getByRole('dialog').getByText('选个金额')
const dot = (page: Page) => entry(page).locator('span[aria-hidden="true"]')

/** Goes on with the key, and waits for the picture of this kind. */
async function goTo(page: Page, key: string, kind: string) {
  await page.keyboard.press(key)
  await expect(picture(page)).toHaveAttribute('data-style', kind)
}

/** Keeps the texts that the pictures are painted with. */
async function recordTexts(page: Page) {
  await page.addInitScript(() => {
    const painted: string[] = []
    Object.assign(window, { painted })
    const fillText = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y) {
      painted.push(text)
      fillText.call(this, text, x, y)
    }
  })
}
const readTexts = (page: Page) => page.evaluate(() => (window as unknown as { painted: string[] }).painted)

/** Eight days in 2026 with 80 words each, twice as fast at the end, with an o for an i now and then. Enough for every picture. */
function getYear(now: Date) {
  const dates = [1, 2, 3, 5, 6, 8, 10, 12].map((month) => daysBefore(now, 2026, month, 20))
  const words: WordRecord[] = dates.flatMap((daysAgo, day) =>
    WORDS.map((word, index) => {
      const place = word.indexOf('i')
      const isMissed = day > 5 && place >= 0
      return {
        word,
        daysAgo,
        hour: 20 + (index % 2),
        wrongCount: isMissed ? 1 : 0,
        mistakes: isMissed ? { [place]: ['o'] } : {},
        timing: Array(word.length - 1).fill(day < 4 ? 300 : 120),
      }
    }),
  )
  // 12 chapters in 72 minutes, and the articles take 6 more.
  const chapters: ChapterRecord[] = Array.from({ length: 12 }, (_, chapter) => ({
    daysAgo: dates[chapter % 8],
    chapter,
    time: chapter % 8 < 4 ? 480 : 120,
  }))
  const texts: Texts = {
    lines: [...round('fox', 'a', dates[7], 8), ...round('wolf', 'b', dates[7], 10), ...round('hare', 'c', dates[7], 13)],
  }
  return { words, chapters, texts }
}

async function openYear(page: Page, now = YEAR_END, more: { words?: WordRecord[]; chapters?: ChapterRecord[] } = {}) {
  await page.clock.setFixedTime(now)
  const { words, chapters, texts } = getYear(now)
  const all = [...(more.words ?? []), ...words].sort((a, b) => b.daysAgo - a.daysAgo)
  return openWithTexts(page, texts, all, [...(more.chapters ?? []), ...chapters])
}

const KINDS = ['days', 'words', 'hours', 'dict', 'speed', 'books', 'mix', 'year']

test('from the sidebar, the keys go through the pictures, and Esc leads back to the practice', async ({ page }) => {
  const errors = await openYear(page)
  await page.goto('/sentences')
  await expect(dot(page)).toBeVisible()
  await entry(page).click()
  await expect(page).toHaveURL(/\/2026$/)
  await expect(page).toHaveTitle('2026 年度回顾 · Qwerty Learner')
  await expect(picture(page)).toHaveAttribute('data-style', 'days')
  await expect(picture(page)).toHaveAttribute('alt', '分享图：8 天 2026 年里，有练习的日子')
  await expect(view(page).getByText('按这个浏览器里的练习记录')).toBeVisible()
  await expect(button(page, '上一张')).toBeDisabled()

  const keys = ['ArrowRight', ' ', 'Enter', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight']
  for (const [index, key] of keys.entries()) {
    await goTo(page, key, KINDS[index + 1])
    await expect(view(page).getByRole('status')).toHaveText(`第 ${index + 2} 张，共 8 张`)
    // Only the first and the last one say where the numbers are from.
    await expect(view(page).getByText('按这个浏览器里的练习记录')).toHaveCount(index === keys.length - 1 ? 1 : 0)
  }
  await expect(picture(page)).toHaveAttribute('alt', '分享图：2026 8 天 80 个单词 1.3 小时 练得最多 CET-4')
  // There is nothing after the last one, and Enter there does nothing that the user did not ask for.
  for (const key of ['ArrowRight', ' ', 'Enter']) await page.keyboard.press(key)
  await expect(view(page).getByRole('status')).toHaveText('第 8 张，共 8 张')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await goTo(page, 'ArrowLeft', 'mix')

  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/sentences$/)
  // It has been opened, so the dot is gone, also after a refresh.
  await expect(entry(page)).toBeVisible()
  await expect(dot(page)).toHaveCount(0)
  await page.reload()
  await expect(entry(page)).toBeVisible()
  await expect(dot(page)).toHaveCount(0)
  expect(errors).toEqual([])
})

test('from the statistics, the buttons go through the pictures, and the cross leads back', async ({ page }) => {
  await openYear(page)
  await expect(band(page)).toBeVisible()
  await band(page).click()
  await expect(picture(page)).toHaveAttribute('data-style', 'days')
  for (const kind of KINDS.slice(1)) {
    await button(page, '下一张').click()
    await expect(picture(page)).toHaveAttribute('data-style', kind)
  }
  await expect(button(page, '下一张')).toHaveCount(0)
  await button(page, '上一张').click()
  await expect(picture(page)).toHaveAttribute('data-style', 'mix')
  // The button of the mouse does not keep the keys: Space goes on, and not back once more.
  await goTo(page, ' ', 'year')

  await button(page, '关闭').click()
  await expect(page).toHaveURL(/\/analysis$/)
  await expect(band(page)).toBeVisible()
  // The way back from the statistics is still the practice, and not the review.
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/$/)
})

test('with the Tab key, Enter and Space press the button that has the focus', async ({ page }) => {
  await openYear(page)
  await page.goto('/2026')
  await expect(picture(page)).toHaveAttribute('data-style', 'days')
  const tabTo = async (name: string, key: string) => {
    for (let i = 0; i < 6 && !(await button(page, name).evaluate((element) => element === document.activeElement)); i++) {
      await page.keyboard.press(key)
    }
    await expect(button(page, name)).toBeFocused()
  }
  await tabTo('下一张', 'Tab')
  await page.keyboard.press('Enter')
  await expect(picture(page)).toHaveAttribute('data-style', 'words')
  await tabTo('上一张', 'Shift+Tab')
  await page.keyboard.press(' ')
  await expect(picture(page)).toHaveAttribute('data-style', 'days')
  // An address that was typed in has nothing to go back to but the practice.
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/$/)
})

test('it is there from December 30 to January 15', async ({ page }) => {
  await openYear(page)
  const visit = async (now: Date, isThere: boolean) => {
    await page.clock.setFixedTime(now)
    await page.goto('/analysis')
    // The review of the year comes with the statistics or not at all.
    await expect(page.locator('#stats-words')).toBeVisible()
    await expect(band(page)).toHaveCount(isThere ? 1 : 0)
    await expect(entry(page)).toHaveCount(isThere ? 1 : 0)
    await page.goto('/2026')
    await expect(page).toHaveURL(isThere ? /\/2026$/ : /\/analysis$/)
    await expect(isThere ? picture(page) : page.locator('#stats-words')).toBeVisible()
  }
  await visit(new Date(2026, 11, 29, 23, 59), false)
  await visit(new Date(2026, 11, 30, 0, 1), true)
  await visit(new Date(2027, 0, 15, 23, 59), true)
  await visit(new Date(2027, 0, 16, 0, 1), false)
})

test('only the records of 2026 count, and after New Year it stays as it was', async ({ page }) => {
  await recordTexts(page)
  const now = new Date(2027, 0, 5, 21)
  const other = (year: number, month: number, date: number, words: string[]): WordRecord[] =>
    words.map((word) => ({ word, daysAgo: daysBefore(now, year, month, date) }))
  await openYear(page, now, {
    words: [
      ...other(2025, 12, 31, ['whisper', 'ceiling']),
      ...other(2027, 1, 1, ['harvest', 'balcony']),
      ...other(2027, 1, 5, ['glacier']),
    ],
    chapters: [
      { daysAgo: daysBefore(now, 2025, 12, 31), chapter: 30, time: 7200 },
      { daysAgo: daysBefore(now, 2027, 1, 1), chapter: 31, time: 7200 },
    ],
  })
  // The statistics have all of them.
  await expect(page.getByRole('heading', { name: '练过 85 个单词' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '一共练了 11 天' })).toBeVisible()
  await band(page).click()
  await expect(picture(page)).toHaveAttribute('alt', /^分享图：8 天 /)
  await goTo(page, 'ArrowRight', 'words')
  await expect(picture(page)).toHaveAttribute('alt', /^分享图：80 个单词 /)
  for (const kind of KINDS.slice(2)) await goTo(page, 'ArrowRight', kind)
  await expect(picture(page)).toHaveAttribute('alt', '分享图：2026 8 天 80 个单词 1.3 小时 练得最多 CET-4')
  const painted = await readTexts(page)
  expect(painted).toContain('2026.12.31')
  expect(painted.join(' ')).not.toMatch(/2027|2025/)
})

test('with fewer than seven days in the year there is nothing to look back on', async ({ page }) => {
  await page.clock.setFixedTime(YEAR_END)
  const day = (daysAgo: number): WordRecord => ({ word: 'cancel', daysAgo })
  const sentence = (daysAgo: number, isSkipped?: boolean): SentenceRecord => ({ word: 'cancel', daysAgo, isSkipped })
  // Six days of 2026, one of them twice, a skipped sentence on the seventh, and a lot of 2025.
  const old = Array.from({ length: 20 }, (_, i) => day(daysBefore(YEAR_END, 2025, 12, 31) + i)).reverse()
  const words = [...old, day(50), day(40), day(30), day(30), day(20)]
  const sentences = [sentence(20), sentence(10), sentence(9)]
  await openWithTexts(page, { sentences: [...sentences, sentence(8, true)] }, words)
  await expect(page.locator('#stats-words')).toBeVisible()
  await expect(band(page)).toHaveCount(0)
  await page.goto('/2026')
  await expect(page).toHaveURL(/\/analysis$/)
  await expect(entry(page)).toHaveCount(0)

  // One more day, with a sentence of an article, is enough.
  await openWithTexts(page, { sentences, lines: round('fox', 'a', 0, 1) })
  await expect(band(page)).toBeVisible()
  await expect(entry(page)).toBeVisible()
  await band(page).click()
  await expect(picture(page)).toHaveAttribute('alt', '分享图：7 天 2026 年里，有练习的日子')
  // One chapter of a long dictionary is no picture, but the year sums up all the same. Less than a minute is not worth a word.
  await page.keyboard.press('End')
  for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowRight')
  await expect(picture(page)).toHaveAttribute('data-style', 'year')
  await expect(picture(page)).toHaveAttribute('alt', '分享图：2026 7 天 1 个单词')
})

test('for someone who only types sentences, they stand in for the words', async ({ page }) => {
  await page.clock.setFixedTime(YEAR_END)
  const sentences = WORDS.slice(0, 21).map((word, index) => ({ word, daysAgo: index % 7 }))
  await openWithTexts(page, { sentences })
  await band(page).click()
  await expect(picture(page)).toHaveAttribute('data-style', 'days')
  await goTo(page, 'ArrowRight', 'sentences')
  for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowRight')
  await expect(picture(page)).toHaveAttribute('alt', /^分享图：2026 7 天 21 句例句 4 分钟/)
})

test('nothing that the user has written or pasted is on a picture', async ({ page }) => {
  await recordTexts(page)
  await page.clock.setFixedTime(YEAR_END)
  await writeDicts(page, { dicts: [dict()], words: ownWords() })
  const days = [0, 1, 2, 3, 4, 5, 6, 7]
  await openWithTexts(
    page,
    {
      lines: ['fox', 'wolf', 'mine'].flatMap((id, index) =>
        round(id, id, index + 1, 10, 12, { keys: [{ word: id === 'mine' ? 'Zhangsan' : 'orchard', timing: Array(7).fill(100) }] }),
      ),
    },
    days.map((daysAgo) => ({ word: 'Lisiwang', daysAgo, dict: ID, wrongCount: 1, mistakes: { 0: ['k'] } })),
    [0, 1].map((chapter) => ({ daysAgo: 0, chapter, time: 60, dict: ID, wordCount: 3, rightCount: 3 })),
  )
  await band(page).click()
  await expect(picture(page)).toHaveAttribute('data-style', 'days')
  const total = Number((await view(page).getByRole('status').textContent())?.match(/共 (\d+) 张/)?.[1])
  for (let index = 1; index < total; index++) {
    const before = (await picture(page).getAttribute('src')) as string
    await page.keyboard.press('ArrowRight')
    await expect(picture(page)).not.toHaveAttribute('src', before)
  }
  await expect(picture(page)).toHaveAttribute('data-style', 'year')
  const painted = (await readTexts(page)).join(' ')
  // The name that the user gave to a dictionary may be there, as in the statistics.
  expect(painted).toContain('医学词汇')
  for (const part of ['Zhang', 'Lisi', 'mine', '已删除']) expect(painted).not.toContain(part)
})

test('saves the picture on show, and an early click waits for the one that the user went to', async ({ page }) => {
  await openYear(page)
  await page.goto('/2026')
  await expect(picture(page)).toHaveAttribute('data-style', 'days')
  const save = async (action: () => Promise<void>) => {
    const [download] = await Promise.all([page.waitForEvent('download'), action()])
    const url = (await picture(page).getAttribute('src')) as string
    const bytes = await page.evaluate(async (url) => Array.from(new Uint8Array(await (await fetch(url)).arrayBuffer())), url)
    const file = readFileSync((await download.path()) as string)
    expect(file.equals(Buffer.from(bytes))).toBe(true)
    expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([1080, 1440])
    return download.suggestedFilename()
  }
  // WebKit on Linux writes the spaces as underscores, and a machine without a language cannot name a file in Chinese.
  const names = (name: string) => [name, name.replace(/ /g, '_'), 'download']
  expect(names('Qwerty Learner 2026 年度回顾 坚持.png')).toContain(await save(() => button(page, '保存').click()))
  // The second click comes right after the first, before the next picture is painted.
  const name = await save(async () => {
    await view(page).evaluate(async (main) => {
      const click = (name: string) =>
        Array.from(main.querySelectorAll('button'))
          .find(({ textContent }) => textContent === name)
          ?.click()
      click('下一张')
      await new Promise((resolve) => setTimeout(resolve))
      click('保存')
    })
    await expect(picture(page)).toHaveAttribute('data-style', 'words')
  })
  expect(names('Qwerty Learner 2026 年度回顾 单词.png')).toContain(name)
})

test('copies the summary, and says so for a moment', async ({ page }) => {
  await page.addInitScript(() => {
    if (!navigator.clipboard) return
    navigator.clipboard.write = async (items) => {
      Object.assign(window, { taken: items })
    }
  })
  await openYear(page)
  await page.goto('/2026')
  await expect(picture(page)).toBeVisible()
  for (const kind of KINDS.slice(1)) await goTo(page, 'ArrowRight', kind)
  await button(page, '复制图片').click()
  await expect(button(page, '已复制')).toBeVisible()
  const size = await page.evaluate(async () => {
    const [item] = (window as unknown as { taken: ClipboardItem[] }).taken
    const image = await createImageBitmap(await item.getType('image/png'))
    return [image.width, image.height]
  })
  expect(size).toEqual([1080, 1440])
  await expect(button(page, '复制图片')).toBeVisible()

  await page.evaluate(() => {
    navigator.clipboard.write = () => Promise.reject(new Error('Not allowed'))
  })
  await button(page, '复制图片').click()
  await expect(view(page).getByRole('alert')).toHaveText('没复制成，请保存图片')
})

test('the donation is one line on the last picture, and opens only on a click', async ({ page }) => {
  await openYear(page)
  await page.goto('/2026')
  await expect(picture(page)).toBeVisible()
  await expect(button(page, '支持我们')).toHaveCount(0)
  for (const kind of KINDS.slice(1)) await goTo(page, 'ArrowRight', kind)
  await expect(view(page).getByText('Qwerty Learner 免费、开源，')).toBeVisible()
  await expect(donation(page)).toHaveCount(0)

  await button(page, '支持我们').click()
  await expect(donation(page)).toBeVisible()
  // The keys belong to the dialog now.
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('main img')).toHaveAttribute('data-style', 'year')
  await page.keyboard.press('Escape')
  await expect(donation(page)).toBeHidden()
  // The word of goodbye goes by itself.
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/\/2026$/)
  await goTo(page, 'ArrowLeft', 'mix')

  // A look at it is no invitation, so it puts off none.
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('donation') ?? '{}'))
  expect(history.lastShownAt).toBeUndefined()
  expect(history).toMatchObject({ dismissals: 0, supports: [] })
})

test('in low and narrow windows everything is in sight', async ({ page }) => {
  await openYear(page)
  for (const [width, height] of [
    [640, 480],
    [1024, 600],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    await page.goto('/analysis')
    await expect(band(page)).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await band(page).click()
    await expect(picture(page)).toBeInViewport({ ratio: 1 })
    for (const kind of KINDS.slice(1)) await goTo(page, 'ArrowRight', kind)
    for (const name of ['关闭', '上一张', '保存', '支持我们']) await expect(button(page, name)).toBeInViewport({ ratio: 1 })
    const box = await picture(page).boundingBox()
    expect(box && box.width / box.height).toBeCloseTo(0.75, 2)
    const line = await view(page).getByText('按这个浏览器里的练习记录').boundingBox()
    expect(box && line && box.y + box.height <= line.y).toBe(true)
  }
})

test('when the pictures cannot be painted, it says so and lets the user out', async ({ page }) => {
  await openYear(page)
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('/2026')
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByRole('button', { name: '关闭', exact: true }).click()
  await expect(page).toHaveURL(/\/$/)
})

test.describe('in English', () => {
  test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('interfaceLanguage', 'en')))
  test('the review has its words', async ({ page }) => {
    await recordTexts(page)
    await openYear(page)
    await page.getByRole('link', { name: 'Your 2026 in review' }).click()
    await expect(picture(page)).toBeVisible()
    for (const kind of KINDS.slice(1)) await goTo(page, 'ArrowRight', kind)
    await expect(button(page, 'Support us')).toBeVisible()
    await expect(view(page)).not.toContainText(/[\u4e00-\u9fff]/)
    expect((await readTexts(page)).join('')).not.toMatch(/[\u4e00-\u9fff]|yearReview/)
  })
})
