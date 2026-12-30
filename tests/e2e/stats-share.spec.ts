import type { ArticleProgress, Texts, WordRecord } from './analysis-helpers'
import { openWithRecords, openWithTexts, round } from './analysis-helpers'
import { ID, dict, words as ownWords, writeDicts } from './custom-dict-helpers'
import type { Page } from './setup'
import { expect, test } from './setup'
import { readFileSync } from 'node:fs'

const cet4: string[] = JSON.parse(readFileSync('public/dicts/CET4_T.json', 'utf-8')).map(({ name }: { name: string }) => name)
/** Words of small letters only, long enough for a pause in the middle. */
const WORDS = cet4.filter((word) => /^[a-z]{6,}$/.test(word)).slice(0, 60)
const WEEKS = [49, 42, 35, 28, 21, 14, 7, 0]

const dialog = (page: Page) => page.getByRole('dialog', { name: /^(分享数据|Share your statistics)$/ })
const picture = (page: Page) => dialog(page).locator('img')
/** Do not read these with `allTextContents`: the Firefox of Playwright crashes when it hands over what it found by the role of a group. */
const choices = (page: Page) => dialog(page).getByRole('group').getByRole('button')
const choice = (page: Page, name: string) => dialog(page).getByRole('group').getByRole('button', { name, exact: true })
const button = (page: Page, name: string) => dialog(page).getByRole('button', { name, exact: true })
const icon = (page: Page, title: string) => page.getByRole('button', { name: `分享「${title}」`, exact: true })
const shareAll = (page: Page) => page.getByRole('button', { name: '分享', exact: true })

/** Keeps the texts that the pictures are painted with, so that a test can see what is on them. */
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

/** The size of the picture on show, and the colour of its top left corner. It is the file that is saved. */
async function readPicture(page: Page) {
  await expect(picture(page)).toBeVisible()
  return picture(page).evaluate(async (image: HTMLImageElement) => {
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const context = canvas.getContext('2d') as CanvasRenderingContext2D
    context.drawImage(image, 0, 0)
    const at = (x: number, y: number) => Array.from(context.getImageData(x, y, 1, 1).data.slice(0, 3)).join(',')
    return { width: image.naturalWidth, height: image.naturalHeight, ground: at(4, 4) }
  })
}

/**
 * Someone with enough practice for every picture: 60 words on 8 days, twice as fast as at first, who types an o for an i, and
 * stops in the middle of four words.
 */
const words: WordRecord[] = WEEKS.flatMap((daysAgo, week) =>
  WORDS.map((word, index) => {
    const place = word.indexOf('i')
    const isMissed = week > 5 && place >= 0
    const timing = Array(word.length - 1).fill(150)
    if (index % 15 === 0) timing[2] = 900
    return { word, daysAgo, hour: 20 + (index % 2), wrongCount: isMissed ? 1 : 0, mistakes: isMissed ? { [place]: ['o'] } : {}, timing }
  }),
)
const chapters = WEEKS.map((daysAgo, week) => ({ daysAgo, chapter: week, time: week < 4 ? 60 : 30, rightCount: week === 0 ? 5 : 20 }))
const finished = (id: string, round: string, lineCount: number): ArticleProgress => ({
  id,
  round,
  line: lineCount,
  lineCount,
  typedCount: lineCount,
  finishCount: 1,
})
const texts: Texts = {
  sentences: ['cancel', 'explosive', 'numerous'].map((word) => ({ word, daysAgo: 3 })),
  lines: [...round('fox', 'a', 9, 8), ...round('wolf', 'b', 6, 10), ...round('hare', 'c', 3, 10)],
  progress: [finished('fox', 'a', 8), finished('wolf', 'b', 10), finished('hare', 'c', 10)],
}
const openAll = (page: Page) => openWithTexts(page, texts, words, chapters)

const NAMES = ['单词', '坚持', '时段', '速度', '词典', '最难的键', '按混的键', '卡住的词', '文章', '句子']
const KINDS = ['words', 'days', 'hours', 'speed', 'dict', 'key', 'mix', 'pauses', 'books', 'sentences']

test('the button of the page opens all pictures, and the arrows go through them', async ({ page }) => {
  const errors = await openAll(page)
  await shareAll(page).click()
  await expect(choices(page)).toHaveText(NAMES)
  await expect(choice(page, '单词')).toHaveAttribute('aria-pressed', 'true')

  const grounds = new Set<string>()
  for (const [index, kind] of KINDS.entries()) {
    // The picture before stays until the next one is painted.
    if (index > 0) {
      const before = (await picture(page).getAttribute('src')) as string
      await page.keyboard.press('ArrowRight')
      await expect(picture(page)).not.toHaveAttribute('src', before)
    }
    await expect(picture(page)).toHaveAttribute('data-style', kind)
    await expect(choice(page, NAMES[index])).toHaveAttribute('aria-pressed', 'true')
    // The row follows, so the choice is always in sight.
    await expect(choice(page, NAMES[index])).toBeInViewport({ ratio: 0.9 })
    const shown = await readPicture(page)
    expect(shown).toMatchObject({ width: 1080, height: 1440 })
    grounds.add(shown.ground)
  }
  expect(grounds.size).toBe(KINDS.length)
  // There is nothing after the last one.
  await page.keyboard.press('ArrowRight')
  await expect(picture(page)).toHaveAttribute('data-style', 'sentences')
  await page.keyboard.press('ArrowLeft')
  await expect(picture(page)).toHaveAttribute('data-style', 'books')

  // Escape closes the dialog, and does not leave the page.
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toBeHidden()
  await expect(page).toHaveURL(/\/analysis$/)
  await expect(shareAll(page)).toBeFocused()
  expect(errors).toEqual([])
})

test('the icon beside a title opens its own picture, which says the same numbers', async ({ page }) => {
  await openAll(page)
  const heading = (name: string | RegExp) => page.getByRole('heading', { name })
  const expectPicture = async (title: string, kind: string, text: string | RegExp) => {
    await icon(page, title).click()
    await expect(picture(page)).toHaveAttribute('data-style', kind)
    await expect(picture(page)).toHaveAttribute('alt', text)
    await page.keyboard.press('Escape')
    await expect(dialog(page)).toBeHidden()
  }

  await expect(heading('练过 60 个单词')).toBeVisible()
  const remembered = (
    await page
      .locator('#stats-words')
      .getByText(/其中 \d+ 个隔天还能打对/)
      .textContent()
  )?.match(/其中 (\d+) 个/)?.[1]
  await expectPicture('练过 60 个单词', 'words', `分享图：60 个单词 亮着的 ${remembered} 个，隔天还能打对`)
  // The page is still where it was, and the next icon opens another one.
  await expectPicture('练过 3 句', 'sentences', '分享图：3 句例句 每一点，是一个句子')
  await expectPicture('打完 3 篇文章', 'books', '分享图：3 篇英文文章 都是一个字母一个字母打完的')
  // Eight days with words, and three more with sentences and articles.
  await expectPicture('一共练了 11 天', 'days', /^分享图：11 天 从 .+第一次练，到今天$/)
  await expectPicture('比刚开始快了 20 WPM', 'speed', '分享图：+20 WPM 打单词的速度，比刚开始快了这么多')
  await expectPicture('这些词，你会在中间停一下', 'pauses', /^分享图：这些词， 我总在中间停一下( [a-z]+){3,5}$/)

  const missed = (await page.locator('#stats-keyboard').textContent())?.match(/每打 100 次大约错 (\d+) 次/)?.[1]
  expect(Number(missed)).toBeGreaterThan(0)
  await expectPicture('I 最容易打错', 'key', `分享图：I 键，是我的冤家 每打 100 次 I，大约错 ${missed} 次`)
  const mixed = words.filter(({ wrongCount }) => wrongCount).length
  await expectPicture('最常按混的键', 'mix', `分享图：想打 I， 按成了 O 到今天，${mixed} 次`)

  const hours = heading(/^多半在 20:00 到 2[123]:00 练$/)
  const title = (await hours.textContent()) ?? ''
  const end = Number(title.match(/到 (\d+):00/)?.[1]) - 12
  await expectPicture(title, 'hours', new RegExp(`^分享图：晚上 8 点到 ${end} 点， 是我的键盘时间 \\d+% 的字母，是这段时间打的$`))
})

test('the keyboard has its picture only while it shows the mistakes', async ({ page }) => {
  await openAll(page)
  const keyboard = page.locator('#stats-keyboard')
  await expect(icon(page, 'I 最容易打错')).toBeVisible()
  await keyboard.getByRole('radio', { name: '打得慢' }).click()
  await expect(keyboard.getByRole('heading').first()).not.toHaveText('I 最容易打错')
  // The one of the mixed up keys is still there.
  await expect(keyboard.getByRole('button', { name: /^分享「/ })).toHaveCount(1)
})

test('each dictionary has a picture of its own, and the one practiced last comes first', async ({ page }) => {
  await openWithRecords(
    page,
    [{ word: 'cancel', daysAgo: 0 }],
    [
      { daysAgo: 2, chapter: 0, time: 60, dict: 'cet6' },
      { daysAgo: 1, chapter: 0, time: 60 },
      { daysAgo: 1, chapter: 2, time: 60 },
    ],
  )
  const icons = page.locator('#stats-words').getByRole('button', { name: /^分享「/ })
  await expect(icons).toHaveCount(3)
  await icon(page, 'CET-4').click()
  await expect(picture(page)).toHaveAttribute('data-style', 'dict')
  await expect(picture(page)).toHaveAttribute('alt', /^分享图：CET-4 练完 2 章 共 \d+ 章$/)
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toBeHidden()

  await icons.nth(2).click()
  await expect(picture(page)).toHaveAttribute('alt', /练完 1 章 共 \d+ 章$/)
  await expect(picture(page)).not.toHaveAttribute('alt', /CET-4/)
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toBeHidden()

  // From the button of the page, it is the one practiced last.
  await shareAll(page).click()
  await choice(page, '词典').click()
  await expect(picture(page)).toHaveAttribute('alt', /^分享图：CET-4 /)
})

test('a dictionary that the user has made and finished says so', async ({ page }) => {
  await writeDicts(page, { dicts: [dict()], words: ownWords() })
  await openWithRecords(
    page,
    [{ word: 'edema', daysAgo: 0, dict: ID }],
    [0, 1].map((chapter) => ({ daysAgo: 0, chapter, time: 60, dict: ID, wordCount: 3, rightCount: 3 })),
  )
  await icon(page, '医学词汇').click()
  await expect(picture(page)).toHaveAttribute('alt', '分享图：医学词汇 打完了 2 章，一章没落')
})

test('saves the picture that is on show, named after the day and what it is about', async ({ page }) => {
  await openAll(page)
  await icon(page, '一共练了 11 天').click()
  await readPicture(page)
  const url = (await picture(page).getAttribute('src')) as string
  const bytes = await page.evaluate(async (url) => Array.from(new Uint8Array(await (await fetch(url)).arrayBuffer())), url)
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, '保存').click()])
  const now = new Date()
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
  const name = `Qwerty Learner ${day} 坚持.png`
  // WebKit on Linux writes the spaces as underscores, and a machine without a language cannot name a file in Chinese.
  expect([name, name.replace(/ /g, '_'), 'download']).toContain(download.suggestedFilename())
  const file = readFileSync((await download.path()) as string)
  expect(file.equals(Buffer.from(bytes))).toBe(true)
  expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([1080, 1440])
})

test('with little practice there are only the pictures that have something to say', async ({ page }) => {
  await openWithRecords(page, [{ word: 'cancel', daysAgo: 0 }], [{ daysAgo: 0, chapter: 0, time: 60 }])
  await expect(page.getByRole('button', { name: /^分享「/ })).toHaveCount(3)
  await shareAll(page).click()
  await expect(choices(page)).toHaveText(['单词', '坚持', '词典'])
  await expect(picture(page)).toHaveAttribute('alt', '分享图：1 个单词 每一点，是一个单词')
})

test('without records there is nothing to share', async ({ page }) => {
  await page.goto('/analysis')
  await expect(page.getByText('还没有练习数据')).toBeVisible()
  await expect(page.getByRole('button', { name: /分享/ })).toHaveCount(0)
})

test('a gain of a few words per minute is on the page, but is no picture', async ({ page }) => {
  await openWithRecords(
    page,
    WEEKS.map((daysAgo) => ({ word: 'cancel', daysAgo })),
    // From 20 to 23 words per minute.
    WEEKS.map((daysAgo, week) => ({ daysAgo, chapter: 0, time: week < 4 ? 60 : 52 })),
  )
  await expect(page.getByRole('heading', { name: '比刚开始快了 3 WPM' })).toBeVisible()
  await expect(icon(page, '比刚开始快了 3 WPM')).toHaveCount(0)
  await shareAll(page).click()
  await expect(choice(page, '单词')).toBeVisible()
  await expect(choice(page, '速度')).toHaveCount(0)
})

test('the title of a text that the user pasted is never on a picture', async ({ page }) => {
  await recordTexts(page)
  const TITLE = 'Private letter to my doctor'
  await openWithTexts(page, {
    lines: [...round('fox', 'a', 9, 8), ...round('wolf', 'b', 6, 10), ...round('mine', 'c', 3, 2), ...round('gone', 'd', 2, 2)],
    progress: [finished('fox', 'a', 8), finished('wolf', 'b', 10), finished('mine', 'c', 2), finished('gone', 'd', 2)],
  })
  await page.evaluate(
    (title) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('ArticleDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('texts', 'readwrite')
          transaction.objectStore('texts').put({ id: 'mine', name: title, wordCount: 12, createdAt: Date.now() })
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
          transaction.onerror = () => reject(transaction.error)
        }
      }),
    TITLE,
  )
  await page.reload()
  await expect(page.locator('#stats-articles')).toContainText(TITLE)
  await icon(page, '打完 4 篇文章').click()
  await readPicture(page)
  // The titles of the library are there, one character below the other.
  const painted = (await readTexts(page)).join('')
  expect(painted).toContain('狐狸和葡萄')
  expect(painted).toContain('狼来了')
  expect(painted).not.toContain('Private')
  expect(painted).not.toContain('已删除')
  await expect(picture(page)).not.toHaveAttribute('alt', /Private/)
})

test('the text of a chapter is in the list, but does not count as an article', async ({ page }) => {
  const id = 'chapter:cet4:0:a-text'
  await openWithTexts(page, {
    ...texts,
    lines: [...(texts.lines ?? []), ...round(id, 'd', 1, 8)],
    progress: [...(texts.progress ?? []), finished(id, 'd', 8)],
  })
  await expect(page.locator('#stats-articles')).toContainText('CET-4 第 1 章的短文')
  await icon(page, '打完 3 篇文章').click()
  await expect(picture(page)).toHaveAttribute('alt', /^分享图：3 篇英文文章/)
})

test('words that are only in a text or a dictionary of the user are never on a picture', async ({ page }) => {
  await recordTexts(page)
  await writeDicts(page, { dicts: [dict()], words: ownWords() })
  const pause = [100, 100, 900, 100, 100, 100, 100]
  const keys = (word: string) => ({ word, timing: pause.slice(0, word.length - 1) })
  /** Typed twice, as only then a pause is no accident. */
  const twice = (word: string, dict: string): WordRecord[] =>
    [1, 0].map((daysAgo) => ({ word, daysAgo, dict, timing: pause.slice(0, word.length - 1) }))
  const article = (id: string, words: string[]) => [
    ...round(id, `${id}-1`, 5, 1, 12, { keys: words.map(keys) }),
    ...round(id, `${id}-2`, 4, 1, 12, { keys: words.map(keys) }),
  ]
  await openWithTexts(
    page,
    // The user has pasted a word that is in a dictionary of the site too.
    { lines: [...article('mine', ['Zhangsan', 'pregnant', 'explode']), ...article('fox', ['orchard'])] },
    [...twice('Lisiwang', ID), ...twice('explode', 'cet4'), ...twice('numerous', 'cet4')],
  )
  // The page is only for the user, and has them all.
  const figure = page.locator('#stats-speed')
  for (const start of ['Zha', 'pre', 'Lis']) await expect(figure).toContainText(start)

  await icon(page, '这些词，你会在中间停一下').click()
  await expect(picture(page)).toHaveAttribute('alt', /^分享图：这些词， 我总在中间停一下( (explode|numerous|orchard)){3}$/)
  const painted = (await readTexts(page)).join(' ')
  for (const part of ['Zha', 'ngsan', 'pre', 'gnant', 'Lis', 'iwang']) expect(painted).not.toContain(part)
})

test('hours on both sides of noon say so', async ({ page }) => {
  await openWithRecords(
    page,
    Array.from({ length: 8 }, (_, daysAgo) => [10, 11, 12].map((hour) => ({ word: 'cancel', daysAgo: daysAgo + 1, hour }))).flat(),
  )
  await icon(page, '多半在 10:00 到 13:00 练').click()
  await expect(picture(page)).toHaveAttribute('alt', /^分享图：上午 10 点到下午 1 点， 是我的键盘时间/)
})

test('in a narrow and low window, the page fits and the buttons of the dialog stay in sight', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 })
  await openAll(page)
  await expect(shareAll(page)).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await shareAll(page).click()
  for (const name of ['复制图片', '保存', '关闭对话框']) await expect(button(page, name)).toBeInViewport({ ratio: 1 })
  const box = await picture(page).boundingBox()
  expect(box && box.width / box.height).toBeCloseTo(0.75, 2)
})

test('the picture is painted in the fonts that come with it', async ({ page }) => {
  await openAll(page)
  await shareAll(page).click()
  await readPicture(page)
  const loaded = await page.evaluate(() =>
    Array.from(document.fonts)
      .filter(({ status }) => status === 'loaded')
      .map(({ family, weight }) => `${family.replace(/"/g, '')} ${weight}`),
  )
  expect(loaded).toEqual(expect.arrayContaining(['QshareSans 400', 'QshareSans 700', 'QshareNumber 400 900']))
})

test.describe('in English', () => {
  test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('interfaceLanguage', 'en')))
  test('the pictures have their words', async ({ page }) => {
    await recordTexts(page)
    const errors = await openAll(page)
    await page.getByRole('button', { name: 'Share', exact: true }).click()
    await expect(choices(page)).toHaveText([
      'Words',
      'Days',
      'Hours',
      'Speed',
      'Dictionary',
      'Worst key',
      'Mixed up',
      'Pauses',
      'Texts',
      'Sentences',
    ])
    await expect(picture(page)).toHaveAttribute('alt', /^Share picture: 60 words \d+ of them shine/)
    await choice(page, 'Hours').click()
    await expect(picture(page)).toHaveAttribute('alt', /^Share picture: 20:00 to 2[123]:00 is my keyboard time/)
    await choice(page, 'Texts').click()
    await expect(picture(page)).toHaveAttribute('data-style', 'books')
    const painted = await readTexts(page)
    // On the back of a book, a long title ends early.
    expect(painted.some((text) => /^The Fox/.test(text))).toBe(true)
    expect(painted.filter((text) => /[\u4e00-\u9fff]/.test(text))).toEqual([])
    expect(errors).toEqual([])
  })

  test('one of something is not many', async ({ page }) => {
    await openWithRecords(page, [{ word: 'cancel', daysAgo: 0 }], [{ daysAgo: 0, chapter: 0, time: 60 }])
    await page.getByRole('button', { name: 'Share', exact: true }).click()
    await expect(picture(page)).toHaveAttribute('alt', /^Share picture: 1 word Every/)
    await choice(page, 'Days').click()
    await expect(picture(page)).toHaveAttribute('alt', /^Share picture: 1 day Of/)
    await choice(page, 'Dictionary').click()
    await expect(picture(page)).toHaveAttribute('alt', /^Share picture: CET-4 1 chapter done/)
  })
})
