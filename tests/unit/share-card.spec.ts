import { formatTime, getFileName, toShareDays } from '@/components/ShareCard/days'
import type { CardData, Font, Measure, Op } from '@/components/ShareCard/layout'
import { CARD_WIDTH, balanceText, fitText, layoutCard } from '@/components/ShareCard/layout'
import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

/** A font in which a Chinese character is as wide as its size, and any other one half of that. */
const measure: Measure = (text, { size, spacing = 0, wordSpacing = 0 }: Font) => {
  const letters = Array.from(text)
  const width = letters.reduce((sum, letter) => sum + (/[\u2e80-\uffef]/.test(letter) ? size : size / 2) + spacing * size, 0)
  return { width: width + letters.filter((letter) => letter === ' ').length * wordSpacing, ascent: size * 0.8, descent: size * 0.2 }
}

const WORDS = 'cancel explosive numerous govern analyse discourage resemble remote salary pollution'.split(' ')
const data: CardData = {
  name: 'CET-4',
  part: '第 1 章',
  date: '2026.12.25',
  wpm: 38,
  accuracy: 99,
  time: '00:32',
  idiom: { word: '快人一手', sentence: '速度快得就像比别人多长了一只手' },
  picture: 5,
  heading: '连续 12 天',
  recentDays: Array.from({ length: 28 }, (_, index) => index > 10),
  weekday: 4,
  words: WORDS,
  quote: { lines: ['One dollar and eighty-seven cents.', 'That was all.'], title: 'The Gift of the Magi', author: 'O. Henry' },
  labels: { accuracy: '正确率', time: '用时', article: '文章', slogan: '为键盘工作者设计的单词记忆与英语肌肉记忆锻炼软件' },
}

type TextOp = Extract<Op, { type: 'text' }>
const texts = (ops: Op[]) => ops.filter((op): op is TextOp => op.type === 'text')
const read = (ops: Op[]) => texts(ops).map(({ text }) => text)
const images = (ops: Op[], image: string) => ops.filter((op) => op.type === 'image' && op.image === image)
const STYLES = ['number', 'idiom', 'days', 'words', 'quote'] as const

test('every style shows the result, the site, its slogan as it is written, and the code', () => {
  for (const style of STYLES) {
    const { ops } = layoutCard(style, data, false, measure)
    const shown = read(ops)
    expect(shown, style).toEqual(expect.arrayContaining(['38', 'WPM', '99%', '正确率', '00:32', '用时', '2026.12.25']))
    expect(shown, style).toEqual(
      expect.arrayContaining(['Qwerty Learner', 'qwerty.kaiyi.cool', '为键盘工作者设计的', '单词记忆与英语肌肉记忆锻炼软件']),
    )
    expect(
      ops.filter((op) => op.type === 'code'),
      style,
    ).toHaveLength(1)
    expect(images(ops, 'picture'), style).toHaveLength(1)
    expect(images(ops, 'logo'), style).toHaveLength(1)
  }
})

test('nothing leaves the card or runs into the foot', () => {
  for (const style of STYLES) {
    for (const wpm of [7, 38, 128]) {
      const { ops } = layoutCard(style, { ...data, wpm, name: '人教版高中英语选择性必修第四册', time: '1:02:15' }, false, measure)
      const foot =
        Math.min(
          ...texts(ops)
            .filter(({ text }) => text === 'Qwerty Learner')
            .map(({ y }) => y),
        ) - 16
      for (const op of ops) {
        if (op.type === 'text') {
          const { width } = measure(op.text, op.font)
          const left = op.align === 'center' ? op.x - width / 2 : op.align === 'right' ? op.x - width : op.x
          expect(left, `${style} ${op.text}`).toBeGreaterThanOrEqual(20)
          expect(left + width, `${style} ${op.text}`).toBeLessThanOrEqual(CARD_WIDTH - 20)
        } else if (op.type === 'image' && op.image !== 'logo') {
          // The feet of the illustration stay a margin above the name of the site.
          expect(op.y + op.height, `${style} ${op.image}`).toBeLessThanOrEqual(foot - 8)
          expect(op.x, style).toBeGreaterThanOrEqual(0)
          expect(op.x + op.width, style).toBeLessThanOrEqual(CARD_WIDTH)
        }
      }
    }
  }
})

test('the illustration stands below the results, and beside the keycaps of the big number', () => {
  for (const style of STYLES) {
    for (const recentDays of [data.recentDays, data.recentDays.map((_, index) => index === 27)]) {
      const { ops } = layoutCard(style, { ...data, recentDays }, false, measure)
      const [illustration] = images(ops, 'picture') as Extract<Op, { type: 'image' }>[]
      const results = texts(ops).filter(({ text }) => ['38', '99%', '00:32', '正确率'].includes(text))
      expect(illustration.y, style).toBeGreaterThan(Math.max(...results.map(({ y }) => y)) + 8)
      for (const key of images(ops, 'key') as Extract<Op, { type: 'image' }>[]) {
        const isBeside = key.x + key.width <= illustration.x
        const isAbove = key.y + key.height <= illustration.y
        expect(isBeside || isAbove, style).toBe(true)
      }
    }
  }
})

test('the top line keeps the chapter and the date whole, and shortens a long name of a dictionary', () => {
  const { ops } = layoutCard('number', { ...data, name: '人教版高中英语选择性必修第四册上下两册合订本的词汇表' }, false, measure)
  const [date, name, part] = texts(ops)
  expect(date.text).toBe('2026.12.25')
  expect(part.text).toBe('第 1 章')
  expect(name.text).toMatch(/^人教版.+…$/)
  const dateLeft = date.x - measure(date.text, date.font).width
  expect(part.x + measure(part.text, part.font).width).toBeLessThanOrEqual(dateLeft - 16)
  expect(name.x + measure(name.text, name.font).width).toBeLessThanOrEqual(part.x - 8)
})

test('the big number gets smaller with three digits, so that WPM stays beside it', () => {
  const size = (wpm: number) =>
    texts(layoutCard('number', { ...data, wpm }, false, measure).ops).find(({ text }) => text === `${wpm}`)?.font.size
  expect(size(38)).toBe(152)
  expect(size(128)).toBe(132)
  expect(size(1280)).toBeLessThan(132)
})

test('the ground follows the illustration in the light pictures, and the dark ones stay dark', () => {
  const ground = (style: 'number' | 'idiom', picture: number, isDark = false) =>
    layoutCard(style, { ...data, picture }, isDark, measure).background
  const grounds = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9].map((picture) => ground('number', picture)))
  // Two illustrations stay on the lilac of the site.
  expect(grounds.size).toBe(8)
  expect(ground('number', 5)).toBe('#f3f2ff')
  expect(ground('number', 8)).toBe('#f3f2ff')
  expect(ground('idiom', 1)).toBe(ground('number', 1))
  expect(ground('number', 1, true)).toBe(ground('number', 5, true))
  expect(ground('number', 1, true)).not.toBe(ground('number', 1))
})

test('the four characters of the idiom are on keycaps, in the two styles that have them', () => {
  for (const style of ['number', 'idiom'] as const) {
    const { ops } = layoutCard(style, data, false, measure)
    expect(images(ops, 'key')).toHaveLength(4)
    expect(read(ops)).toEqual(expect.arrayContaining(['快', '人', '一', '手']))
  }
  expect(read(layoutCard('idiom', data, false, measure).ops)).toContain('速度快得就像比别人多长了一只手')
  expect(images(layoutCard('days', data, false, measure).ops, 'key')).toHaveLength(0)
})

test('the calendar ends today in the row of this week, and is left out while it has nothing to show', () => {
  const boxes = (recentDays: boolean[], weekday: number) =>
    layoutCard('days', { ...data, recentDays, weekday }, false, measure).ops.filter((op) => op.type === 'box')
  const all = Array.from({ length: 28 }, () => true)
  expect(boxes(all, 4)).toHaveLength(26)
  expect(boxes(all, 0)).toHaveLength(22)
  expect(boxes(all, 6)).toHaveLength(28)

  const firstDay = Array.from({ length: 28 }, (_, index) => index === 27)
  const { ops } = layoutCard('days', { ...data, recentDays: firstDay, heading: '第 1 天' }, false, measure)
  expect(ops.filter((op) => op.type === 'box' || op.type === 'ring')).toHaveLength(0)
  expect(read(ops)).toContain('第 1 天')

  // Only the days that the calendar shows count: three days of practice four weeks ago leave it empty.
  const longAgo = Array.from({ length: 28 }, (_, index) => index < 2 || index === 27)
  expect(boxes(longAgo, 0)).toHaveLength(0)
  const { ops: withRing } = layoutCard('days', data, false, measure)
  expect(withRing.filter((op) => op.type === 'ring')).toHaveLength(1)
})

test('the words fill five lines at most, and the results follow them', () => {
  const lines = (words: string[]) =>
    texts(layoutCard('words', { ...data, words }, false, measure).ops).filter(({ font }) => font.family === 'mono')
  const few = lines(WORDS.slice(0, 3))
  expect(few.map(({ text }) => text).join(' ')).toBe(WORDS.slice(0, 3).join(' '))
  const many = lines(Array.from({ length: 12 }, () => WORDS).flat())
  expect(many).toHaveLength(5)
  expect(many[4].text).toMatch(/…$/)
  for (const { text, font } of many) expect(measure(text, font).width).toBeLessThanOrEqual(CARD_WIDTH - 56)

  const statsTop = (words: string[]) =>
    texts(layoutCard('words', { ...data, words }, false, measure).ops).find(({ text }) => text === '38')?.y ?? 0
  expect(statsTop(WORDS)).toBeGreaterThan(statsTop(WORDS.slice(0, 3)))
})

test('a dot tells the phrases apart, and nothing is wider than the card', () => {
  const lines = (words: string[]) =>
    texts(layoutCard('words', { ...data, words }, false, measure).ops).filter(({ font }) => font.family === 'mono')
  const PHRASES = ['blow up', 'boil down to', 'abide', 'book in']
  expect(lines(PHRASES).map(({ text }) => text)).toEqual(['blow up · boil down to · abide · book', 'in'])
  // Single words need no dot.
  expect(lines(WORDS).some(({ text }) => text.includes('·'))).toBe(false)

  // The last line ends with the dots of "and so on" alone.
  for (let count = 12; count < 30; count++) {
    const many = lines(Array.from({ length: count }, (_, index) => PHRASES[index % 4]))
    if (many.length === 5 && many[4].text.endsWith('…')) expect(many[4].text).toMatch(/[a-z]…$/)
  }

  const [long] = lines(['pneumonoultramicroscopicsilicovolcanoconiosis'])
  expect(long.text).toMatch(/^pneumono.+…$/)
  expect(measure(long.text, long.font).width).toBeLessThanOrEqual(CARD_WIDTH - 56)
})

test('the quote is three lines at most, with the title and the author under it', () => {
  const quote = {
    ...data.quote,
    lines: ['It was the best of times, it was the worst of times, it was the age of wisdom, it was the age of foolishness.'],
  }
  const { ops } = layoutCard('quote', { ...data, quote: quote as CardData['quote'] }, false, measure)
  const lines = texts(ops).filter(({ font }) => font.family === 'serif' && !font.isItalic)
  expect(lines).toHaveLength(3)
  expect(lines[2].text).toMatch(/…$/)
  expect(read(ops)).toEqual(expect.arrayContaining(['The Gift of the Magi', 'O. Henry', '文章']))
  // Sentences that fit stay whole. What fits no more is left out, instead of cut.
  const quoted = (sentences: string[]) => {
    const { ops } = layoutCard('quote', { ...data, quote: { ...quote, lines: sentences } }, false, measure)
    return texts(ops)
      .filter(({ font }) => font.family === 'serif' && !font.isItalic)
      .map(({ text }) => text)
      .join(' ')
  }
  const LONG = 'Long, complicated sentences often mean that you are not sure what you want to say.'
  expect(quoted(['One dollar and eighty-seven cents.', 'That was all.'])).toBe('One dollar and eighty-seven cents. That was all.')
  expect(quoted(['Express only one idea in each sentence.', LONG])).toBe('Express only one idea in each sentence.')
  // A few letters, or a line of a poem that goes on, do not stand on their own.
  expect(quoted(['Yes, sir.', LONG])).toMatch(/^Yes, sir\. Long.+…$/)
  expect(quoted(['The sun was shining on the sea,', LONG])).toMatch(/^The sun was shining on the sea, Long.+…$/)
  // The last line ends after a whole word, without the mark that followed it.
  const lastLine = (sentence: string) => {
    const { ops } = layoutCard('quote', { ...data, quote: { ...quote, lines: [sentence, 'And there is more.'] } }, false, measure)
    return texts(ops).filter(({ font }) => font.family === 'serif' && !font.isItalic)[2].text
  }
  expect(lastLine(Array.from({ length: 30 }, () => 'winter,').join(' '))).toMatch(/winter…$/)
  expect(lastLine('Once upon a time in the middle of winter, when the flakes of snow were falling like feathers')).toMatch(
    / (snow|were|of|flakes|the|when|falling)…$/,
  )
  // The name of the article is under the quote, not in the top line.
  expect(read(ops).filter((text) => text === 'The Gift of the Magi')).toHaveLength(1)

  // A long title gives way to the author.
  const long = { ...quote, title: 'The Life and Opinions of Tristram Shandy, Gentleman, in Nine Volumes' } as CardData['quote']
  const shown = texts(layoutCard('quote', { ...data, quote: long }, false, measure).ops)
  const author = shown.find(({ text }) => text === 'O. Henry') as TextOp
  const title = shown.find(({ font }) => font.isItalic) as TextOp
  expect(title.text).toMatch(/^The Life(.* (and|Opinions|of|Tristram|Shandy|Gentleman|in|Nine))?…$/)
  expect(title.x + measure(title.text, title.font).width).toBeLessThan(author.x)
  expect(author.x + measure(author.text, author.font).width).toBeLessThanOrEqual(CARD_WIDTH - 30)

  // The translator is named where there is room.
  const authors = (title: string) =>
    read(layoutCard('quote', { ...data, quote: { ...quote, title, author: 'Anton Chekhov, translated by Constance' } }, false, measure).ops)
  expect(authors('Vanka')).toContain('Anton Chekhov, translated by Constance')
  expect(authors('A Rather Longer Title')).toContain('Anton Chekhov')

  // So does a long author, and both stay on the card.
  for (const title of ['Plain Words', long?.title ?? '']) {
    const by = 'Plain Language Action and Information Network (U.S. government)'
    const both = texts(layoutCard('quote', { ...data, quote: { ...quote, title, author: by } }, false, measure).ops)
    const shownAuthor = both.find(({ text }) => text.startsWith('Plain Language')) as TextOp
    const shownTitle = both.find(({ font }) => font.isItalic) as TextOp
    expect(shownAuthor.text).toMatch(/^Plain Language.+…$/)
    expect(shownTitle.x + measure(shownTitle.text, shownTitle.font).width).toBeLessThan(shownAuthor.x)
    expect(shownAuthor.x + measure(shownAuthor.text, shownAuthor.font).width).toBeLessThanOrEqual(CARD_WIDTH - 30)
  }
  expect(read(layoutCard('quote', { ...data, quote: { ...quote, title: 'Plain Words' } }, false, measure).ops)).toContain('Plain Words')
})

test('an English slogan wraps before the code', () => {
  const slogan = 'Words learning and English muscle memory training software designed for keyboard workers'
  const { ops } = layoutCard('number', { ...data, labels: { ...data.labels, slogan } }, false, measure)
  const code = ops.find((op) => op.type === 'code')
  const lines = texts(ops).filter(({ font }) => font.family === 'sans' && font.size === 9.5)
  expect(lines.map(({ text }) => text).join(' ')).toBe(slogan)
  expect(lines.length).toBeGreaterThan(1)
  for (const { text, x, font } of lines) expect(x + measure(text, font).width).toBeLessThan(code?.x ?? 0)
})

test('a text that does not fit ends with an ellipsis, and a long line breaks into two of about the same length', () => {
  const font: Font = { family: 'sans', size: 10, weight: 400 }
  expect(fitText('practice', font, 100, measure)).toBe('practice')
  expect(fitText('practice makes perfect', font, 50, measure)).toBe('practice…')
  expect(balanceText('打字精度极高', font, 100, measure)).toEqual(['打字精度极高'])
  const [first, second] = balanceText('打字速度快得让人感到狂飙突进的冲劲', font, 120, measure)
  expect(first + second).toBe('打字速度快得让人感到狂飙突进的冲劲')
  expect(second).not.toMatch(/^[，。]/)
  expect(Math.abs(first.length - second.length)).toBeLessThanOrEqual(2)
  // A break after a comma does not split a word.
  const explain: Font = { family: 'sans', size: 11.5, weight: 400 }
  expect(balanceText('打字速度和精度都非常出色，攻守兼备，所向披靡。', explain, 260, measure)).toEqual([
    '打字速度和精度都非常出色，',
    '攻守兼备，所向披靡。',
  ])
  // But not one that is far from the middle.
  expect(balanceText('嗯，二三四五六七八九十一二', font, 70, measure)[0].length).toBeGreaterThan(4)
  const slogans: { sentence: string }[] = JSON.parse(readFileSync('src/locales/zh/translation.json', 'utf-8')).share.slogans
  for (const { sentence } of slogans) {
    const [first, second] = balanceText(sentence, explain, 260, measure)
    if (second) expect(first).toMatch(/，$/)
  }
  // Where two breaks are as good, the comma stays at the end of the first line.
  expect(balanceText('一二三四五，六七八九十', font, 70, measure)).toEqual(['一二三四五，', '六七八九十'])
  expect(balanceText('A bolt of lightning racing across the keyboard', font, 150, measure)).toEqual([
    'A bolt of lightning',
    'racing across the keyboard',
  ])
})

test('today always counts as a day of practice, and the days in a row end today', () => {
  expect(toShareDays([], '2026-12-25')).toMatchObject({ streak: 1, total: 1, weekday: 4 })
  const days = toShareDays(['2026-12-24', '2026-12-23', '2026-12-20', '2026-10-01'], '2026-12-25')
  expect(days).toMatchObject({ streak: 3, total: 5 })
  expect(days.recentDays).toHaveLength(28)
  expect(days.recentDays.slice(-6)).toEqual([true, false, false, true, true, true])
  expect(days.recentDays.filter(Boolean)).toHaveLength(4)
  // Monday is the first day of the row, and Sunday the last.
  expect(toShareDays([], '2026-12-21').weekday).toBe(0)
  expect(toShareDays([], '2026-12-27').weekday).toBe(6)
  // Across the end of a month.
  expect(toShareDays(['2026-02-28', '2026-02-27'], '2026-03-01').streak).toBe(3)
})

test('the time shows hours only when there are some', () => {
  expect(formatTime(32)).toBe('00:32')
  expect(formatTime(408)).toBe('06:48')
  expect(formatTime(3735)).toBe('1:02:15')
  expect(formatTime(0)).toBe('00:00')
})

test('the file is named after the day and what was practiced, without characters that a file cannot have', () => {
  expect(getFileName('2026-12-25', 'CET-4', '第 1 章')).toBe('Qwerty Learner 2026-12-25 CET-4 第 1 章.png')
  expect(getFileName('2026-12-25', 'The Gift of the Magi')).toBe('Qwerty Learner 2026-12-25 The Gift of the Magi.png')
  expect(getFileName('2026-12-25', 'a/b\\c:d*e?f"g<h>i|j', '')).toBe('Qwerty Learner 2026-12-25 a b c d e f g h i j.png')
  expect(getFileName('2026-12-25', '词'.repeat(200)).length).toBeLessThan(100)
})

test('the fonts of the picture have every character of the texts that are always on it', () => {
  const zh = JSON.parse(readFileSync('src/locales/zh/translation.json', 'utf-8'))
  const en = JSON.parse(readFileSync('src/locales/en/translation.json', 'utf-8'))
  const coverage: Record<string, string> = JSON.parse(readFileSync('src/components/ShareCard/fonts/coverage.json', 'utf-8'))
  const missing = (font: string, text: string) => Array.from(new Set(text)).filter((letter) => !coverage[font].includes(letter))
  for (const locale of [zh, en]) {
    const idioms: { word: string; sentence: string }[] = locale.share.slogans
    expect(missing('share-sans-700', idioms.map(({ word }) => word).join(''))).toEqual([])
    expect(
      missing(
        'share-sans-400',
        idioms.map(({ sentence }) => sentence).join('') + locale.result.accuracy + locale.result.time + locale.about.slogan,
      ),
    ).toEqual([])
    expect(missing('share-serif-700', (locale.share.card.streak + locale.share.card.day).replace(/\{\{total\}\}/g, '0123456789,'))).toEqual(
      [],
    )
    // The keycaps hold four characters.
    for (const { word } of idioms) expect(Array.from(word), word).toHaveLength(4)
  }
})
