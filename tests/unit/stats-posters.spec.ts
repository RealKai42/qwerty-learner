import type { Font, Measure, Op } from '@/components/ShareCard/layout'
import { CARD_WIDTH, FOOT_TOP } from '@/components/ShareCard/layout'
import type { Poster } from '@/pages/Analysis/share/posters'
import { MAX_BOOKS, YEAR_COLORS, getYearCells, layoutPoster } from '@/pages/Analysis/share/posters'
import { getChapterLevel, getDayLevel, isPause } from '@/pages/Analysis/stats/levels'
import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

/** A font in which a Chinese character is as wide as its size, and any other one 0.6 of that. */
const measure: Measure = (text, { size, spacing = 0 }: Font) => {
  const width = Array.from(text).reduce((sum, letter) => sum + (/[\u2e80-\uffef]/.test(letter) ? size : size * 0.6) + spacing * size, 0)
  return { width, ascent: size * 0.8, descent: size * 0.2 }
}
const SLOGAN = '为键盘工作者设计的单词记忆与英语肌肉记忆锻炼软件'
const layout = (poster: Poster) => layoutPoster(poster, { date: '2026.12.25', slogan: SLOGAN }, measure)

type Box = { left: number; right: number; top: number; bottom: number; what: string }

/** Where the ink of every part is. The parts in a group are turned and cut as on the picture. */
function getBoxes(ops: Op[]): Box[] {
  return ops.flatMap((op): Box[] => {
    switch (op.type) {
      case 'text': {
        const { width, ascent } = measure(op.text, op.font)
        const left = op.align === 'center' ? op.x - width / 2 : op.align === 'right' ? op.x - width : op.x
        return [{ left, right: left + width, top: op.y - ascent, bottom: op.y, what: op.text }]
      }
      case 'box':
        return [{ left: op.x, right: op.x + op.width, top: op.y, bottom: op.y + op.height, what: `box ${op.color}` }]
      case 'dots':
        return op.points.map(([x, y]) => ({
          left: x - op.radius,
          right: x + op.radius,
          top: y - op.radius,
          bottom: y + op.radius,
          what: 'dot',
        }))
      case 'sector':
        return [{ left: op.x - op.outer, right: op.x + op.outer, top: op.y - op.outer, bottom: op.y + op.outer, what: 'sector' }]
      case 'curve':
        return op.points.map(([x, y]) => ({ left: x, right: x, top: y, bottom: y, what: 'curve' }))
      case 'group': {
        const [sin, cos] = [Math.sin(op.angle ?? 0), Math.cos(op.angle ?? 0)]
        return getBoxes(op.ops).map(({ left, right, top, bottom, what }) => {
          const corners = [
            [left, top],
            [right, top],
            [left, bottom],
            [right, bottom],
          ].map(([x, y]) => [op.x + x * cos - y * sin, op.y + x * sin + y * cos])
          const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)]
          const box = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys), what }
          if (!op.clip) return box
          const { x, y, width, height } = op.clip
          return {
            left: Math.max(box.left, x),
            right: Math.min(box.right, x + width),
            top: Math.max(box.top, y),
            bottom: Math.min(box.bottom, y + height),
            what,
          }
        })
      }
      default:
        return []
    }
  })
}

type TextOp = Extract<Op, { type: 'text' }>
const flat = (ops: Op[]): Op[] => ops.flatMap((op) => (op.type === 'group' ? flat(op.ops) : [op]))
const read = (poster: Poster) =>
  flat(layout(poster).ops)
    .filter((op): op is TextOp => op.type === 'text')
    .map(({ text }) => text)
const boxesOf = (poster: Poster) => flat(layout(poster).ops).filter((op): op is Extract<Op, { type: 'box' }> => op.type === 'box')

const base = { topic: '主题', summary: '' }
const range = <T>(length: number, get: (index: number) => T) => Array.from({ length }, (_, index) => get(index))

const dots = (count: number, kind: 'words' | 'sentences' = 'words'): Poster => ({
  ...base,
  kind,
  value: count.toLocaleString('en'),
  unit: '个单词',
  note: `亮着的 ${count.toLocaleString('en')} 个，隔天还能打对`,
  stages: range(count, (index) => (index % 3) as 0 | 1 | 2),
})
const days = (count: number, offset = 6): Poster => ({
  ...base,
  kind: 'days',
  value: '1,144',
  unit: '天',
  note: '从 2023 年 12 月 25 日第一次练，到今天',
  months: range(count, (month) => ({
    name: `${month + 1} 月`,
    offset,
    levels: range(31, (day) => (day % 5) as 0 | 1 | 2 | 3 | 4),
    futureFrom: month === count - 1 ? 25 : 99,
  })),
})
const hours = (start: number): Poster => ({
  ...base,
  kind: 'hours',
  title: ['晚上 10 点到 12 点，', '是我的键盘时间'],
  note: '67% 的字母，是这段时间打的',
  counts: range(24, (hour) => (hour >= start && hour < start + 3 ? 5000 : hour % 4 ? 0 : 200)),
  start,
  end: start + 3,
})
const speed = (speeds: number[]): Poster => ({
  ...base,
  kind: 'speed',
  value: '+106',
  unit: 'WPM',
  note: '打单词的速度，比刚开始快了这么多',
  speeds,
  first: Math.round(speeds[0]),
  recent: Math.round(speeds[speeds.length - 1]),
})
const dict = (chapters: number, name = 'CET-4'): Poster => ({
  ...base,
  kind: 'dict',
  name,
  status: `练完 ${chapters - 1} 章`,
  note: `共 ${chapters} 章`,
  levels: range(chapters, (index) => (index === chapters - 1 ? undefined : ((index % 3) as 0 | 1 | 2))),
})
const key = (letter: string): Poster => ({
  ...base,
  kind: 'key',
  title: [`${letter} 键，是我的冤家`],
  note: `每打 100 次 ${letter}，大约错 9 次`,
  letter,
})
const mix = (expected: string, typed: string): Poster => ({
  ...base,
  kind: 'mix',
  title: [`想打 ${expected}，`, `按成了 ${typed}`],
  note: '到今天，129 次',
  expected,
  typed,
})
const pauses = (words: { parts: string[]; pauses: number[] }[]): Poster => ({
  ...base,
  kind: 'pauses',
  title: ['这些词，', '我总在中间停一下'],
  words,
})
const books = (count: number, getName: (index: number) => string = () => '小红帽', lineCount = 60): Poster => ({
  ...base,
  kind: 'books',
  value: `${count}`,
  unit: '篇英文文章',
  note: '都是一个字母一个字母打完的',
  books: range(count, (index) => ({ name: getName(index), lineCount: lineCount * (index % 3) })),
})

type Year = Extract<Poster, { kind: 'year' }>
const year = (values: string[], name?: string, futureFrom = 365): Year => ({
  ...base,
  kind: 'year',
  levels: range(365, (index) => (index % 5) as 0 | 1 | 2 | 3 | 4),
  futureFrom,
  note: '一格是一天，越亮练得越多',
  figures: values.map((value, index) => ({ value, unit: ['天', '个单词', '小时'][index] })),
  most: name ? { label: '练得最多', name } : undefined,
})

const PAUSE_WORDS = [
  { parts: ['pneumonoultramicroscopic', 'silicovolcanoconiosis'], pauses: [9000] },
  { parts: ['a', 'b', 'c', 'd', 'e', 'f'], pauses: [401, 5000, 700, 800, 900] },
  { parts: ['misc', 'ellaneous'], pauses: [650] },
]
const EXTREMES: [string, Poster][] = [
  ...[1, 2, 50, 99, 1000, 4576, 20_000].flatMap((count): [string, Poster][] => [
    [`${count} words`, dots(count)],
    [`${count} sentences`, dots(count, 'sentences')],
  ]),
  ...range(12, (index): [string, Poster] => [`${index + 1} months`, days(index + 1)]),
  ...range(22, (start): [string, Poster] => [`from ${start}:00`, hours(start)]),
  ['a flat speed', speed(range(5, () => 40))],
  ['a rising speed', speed(range(150, (week) => 20 + week))],
  ['a falling start', speed([90, 40, 30, 20, 25, 60, 100, 126])],
  ...[1, 2, 5, 30, 131, 600, 2000].map((count): [string, Poster] => [`${count} chapters`, dict(count)]),
  ['a long name', dict(20, '人教版高中英语选择性必修第四册上下两册合订本的词汇表')],
  ['a long English name', dict(20, 'Categorized Vocabulary for the Graduate Entrance Examination, Second Edition')],
  ...Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ').map((letter): [string, Poster] => [`key ${letter}`, key(letter)]),
  ['mixed up', mix('I', 'O')],
  ['wide letters', mix('W', 'M')],
  ['long words', pauses(PAUSE_WORDS)],
  ['five words', pauses([...PAUSE_WORDS, ...PAUSE_WORDS].slice(0, 5))],
  ...range(MAX_BOOKS - 2, (index): [string, Poster] => [`${index + 3} books`, books(index + 3)]),
  ['long titles', books(20, () => '一个名字特别特别长的英文文章的中文标题《上》（节选）')],
  ['English titles', books(20, () => 'The Life and Opinions of Tristram Shandy, Gentleman')],
  ['no titles', books(5, () => '')],
  ['a year', year(['145', '3,471', '5.8'], 'CET-4', 363)],
  ['a great year', year(['365', '108,888', '2,888.8'], '人教版高中英语选择性必修第四册上下两册合订本的词汇表')],
  ['a year with a long English name', year(['365', '20,000', '365'], 'Categorized Vocabulary for the Graduate Entrance Examination')],
  ['a year of only sentences without a dictionary', year(['7', '12'])],
]

test('nothing leaves the card or runs into the foot, however little or much there is', () => {
  for (const [name, poster] of EXTREMES) {
    const { ops } = layout(poster)
    // The foot is the last part of every picture, and starts with the logo.
    const logo = ops.findIndex((op) => op.type === 'image')
    expect(logo, name).toBeGreaterThan(0)
    // The keyboard and the line of the speed go to the edges, and the rest keeps a margin.
    const [minLeft, maxRight] = [
      poster.kind === 'speed' || poster.kind === 'key' ? 0 : 14,
      poster.kind === 'key' ? CARD_WIDTH : CARD_WIDTH - 14,
    ]
    const isInside = ({ left, right, top, bottom }: Box) =>
      left >= minLeft - 0.01 && right <= maxRight + 0.01 && top >= 20 && bottom <= FOOT_TOP - 4
    const outside = getBoxes(ops.slice(0, logo)).filter((box) => !isInside(box))
    expect(outside.slice(0, 3), name).toEqual([])
  }
})

test('the texts of a picture do not run into each other', () => {
  for (const [name, poster] of EXTREMES) {
    // The letters on the keys and the titles of the books are in groups, and have their own places.
    const texts = layout(poster).ops.filter((op): op is TextOp => op.type === 'text')
    const boxes = getBoxes(texts)
    const isApart = (one: Box, other: Box) =>
      one.right <= other.left + 0.5 || other.right <= one.left + 0.5 || one.bottom <= other.top + 0.5 || other.bottom <= one.top + 0.5
    const touching = boxes.flatMap((one, index) =>
      boxes.slice(index + 1).flatMap((other) => (isApart(one, other) ? [] : [`${one.what} | ${other.what}`])),
    )
    expect(touching, name).toEqual([])
  }
})

test('every picture has its topic, the date, the site, the slogan as it is written, and the code', () => {
  for (const [name, poster] of EXTREMES) {
    const shown = read(poster)
    expect(shown.slice(0, 2), name).toEqual(['主题', '2026.12.25'])
    expect(shown, name).toEqual(
      expect.arrayContaining(['Qwerty Learner', 'qwerty.kaiyi.cool', '为键盘工作者设计的', '单词记忆与英语肌肉记忆锻炼软件']),
    )
    expect(
      layout(poster).ops.filter((op) => op.type === 'code'),
      name,
    ).toHaveLength(1)
  }
})

test('there is one dot for each word, in the colour of its stage', () => {
  for (const count of [1, 99, 4576, 20_000]) {
    const groups = layout(dots(count)).ops.filter((op): op is Extract<Op, { type: 'dots' }> => op.type === 'dots')
    // The last three are the stages. Before them can be the glow.
    const stages = groups.slice(-3).map(({ points }) => points.length)
    expect(stages.reduce((sum, length) => sum + length, 0)).toBe(count)
    expect(stages).toEqual([0, 1, 2].map((stage) => range(count, (index) => index % 3).filter((other) => other === stage).length))
    const places = groups.slice(-3).flatMap(({ points }) => points.map((point) => point.map((part) => part.toFixed(2)).join()))
    expect(new Set(places).size).toBe(count)
  }
})

test('the calendar has a square for each day, under the day of the week that it was', () => {
  const months = [
    { name: '11 月', offset: 6, levels: range(30, () => 0 as const), futureFrom: 99 },
    { name: '12 月', offset: 1, levels: range(31, (day) => (day === 0 ? 4 : 0) as 0 | 4), futureFrom: 25 },
  ]
  const boxes = boxesOf({ ...(days(2) as Extract<Poster, { kind: 'days' }>), months })
  expect(boxes).toHaveLength(61)
  // The first of November is a Sunday, and the second starts the next row on the left.
  expect(boxes[0].x).toBeGreaterThan(boxes[1].x)
  expect(boxes[1].y).toBeGreaterThan(boxes[0].y)
  expect(boxes[1].x).toBe(boxes[8].x)
  // The days to come do not look like days without practice.
  const [, december] = [boxes.slice(0, 30), boxes.slice(30)]
  expect(december[0].color).not.toBe(december[1].color)
  expect(new Set(december.slice(1, 25).map(({ color }) => color)).size).toBe(1)
  expect(december[25].color).not.toBe(december[24].color)
})

test('the year is made of 365 squares, one for each day from the left to the right', () => {
  const cells = getYearCells()
  expect(cells).toHaveLength(365)
  expect(new Set(cells.map(String)).size).toBe(365)
  // Down each column first.
  expect([...cells].sort(([ax, ay], [bx, by]) => ax - bx || ay - by)).toEqual(cells)

  const boxes = boxesOf(year(['1', '2', '3'], 'CET-4', 363)).slice(0, 365)
  expect(boxes.slice(0, 5).map(({ color }) => color)).toEqual(YEAR_COLORS)
  expect(boxes[362].color).toBe(YEAR_COLORS[362 % 5])
  // The last two days have not come yet, which is not the same as a day without practice.
  expect(boxes[363].color).toBe(boxes[364].color)
  expect(YEAR_COLORS).not.toContain(boxes[363].color)
})

test('the clock marks the hours of its title, and has a mark for every other hour', () => {
  const sectors = layout(hours(20)).ops.filter((op): op is Extract<Op, { type: 'sector' }> => op.type === 'sector')
  expect(sectors).toHaveLength(24)
  const marked = sectors.flatMap(({ color }, hour) => (color === sectors[20].color ? [hour] : []))
  expect(marked).toEqual([20, 21, 22])
  // More letters reach further, and an hour without any still has its edge.
  expect(sectors[20].outer).toBeGreaterThan(sectors[4].outer)
  expect(sectors[4].outer).toBeGreaterThan(sectors[5].outer)
  expect(sectors[5].outer).toBeGreaterThan(sectors[5].inner)
  // The light of the picture is the one of the hours.
  const [morning, noon, night] = [6, 11, 20].map((start) => layout(hours(start)).background)
  expect(new Set([morning, noon, night]).size).toBe(3)
  expect(layout(hours(0)).background).toBe(night)
})

test('a dictionary has a square for each chapter, and the ones not done look so', () => {
  const boxes = boxesOf(dict(131))
  expect(boxes).toHaveLength(131)
  expect(new Set(boxes.slice(0, 130).map(({ color }) => color)).size).toBe(3)
  expect(boxes.slice(0, 130).map(({ color }) => color)).not.toContain(boxes[130].color)
  expect(read(dict(20, 'Categorized Vocabulary for the Graduate Entrance Examination, Second Edition'))[2]).toMatch(/^Categorized .+…$/)
  expect(read(dict(20))[2]).toBe('CET-4')
})

test('the key of the title is pressed on the keyboard, with its neighbours around it', () => {
  for (const letter of Array.from('ABCDEFGHJKLMNOPQRSTUVWXYZ')) {
    const group = layout(key(letter)).ops.find((op) => op.type === 'group') as Extract<Op, { type: 'group' }>
    const letters = getBoxes([group]).filter(({ what }) => /^[A-Z]$/.test(what))
    const pressed = letters.find(({ what }) => what === letter)
    // All of its letter is in the picture.
    expect(pressed?.left, letter).toBeGreaterThan(20)
    expect(pressed?.right, letter).toBeLessThan(CARD_WIDTH - 20)
    expect((pressed?.bottom ?? 0) - (pressed?.top ?? 0), letter).toBeGreaterThan(20)
    expect(letters.length, letter).toBeGreaterThan(5)
  }
  // A capital I has its serifs, so it is no longer a text.
  expect(read(key('I'))).not.toContain('I')
  expect(read(mix('I', 'O'))).toContain('O')
})

test('a longer pause is a longer line, between the letters where it was', () => {
  const lines = boxesOf(pauses(PAUSE_WORDS))
  expect(lines).toHaveLength(7)
  const [, , long, short] = lines
  expect(long.width).toBeGreaterThan(short.width)
  const shown = read(pauses([{ parts: ['misc', 'ell', 'aneous'], pauses: [650, 1300] }]))
  expect(shown).toEqual(expect.arrayContaining(['misc', 'ell', 'aneous']))
  const [first, second] = boxesOf(pauses([{ parts: ['misc', 'ell', 'aneous'], pauses: [450, 900] }]))
  expect(second.width / first.width).toBeCloseTo(2)
})

test('each book has its title from top to bottom, and one without a title is only a cover', () => {
  const titled = layout(books(4, () => '小红帽')).ops.filter((op) => op.type === 'group')
  expect(titled).toHaveLength(4)
  const letters = flat(titled).filter((op): op is TextOp => op.type === 'text')
  expect(
    letters
      .slice(0, 3)
      .map(({ text }) => text)
      .join(''),
  ).toBe('小红帽')
  expect(letters[0].y).toBeLessThan(letters[1].y)
  const untitled = layout(books(4, () => '')).ops.filter((op) => op.type === 'group')
  expect(untitled).toHaveLength(4)
  expect(flat(untitled).filter((op) => op.type === 'text')).toHaveLength(0)
  // In two rows of books, a long title is in two columns from right to left, and no letter is tiny.
  const name = '所有的孩子都在等夏天回来'
  const [book] = layout(books(20, () => name)).ops.filter((op) => op.type === 'group')
  const columns = flat([book]).filter((op): op is TextOp => op.type === 'text')
  expect(columns.map(({ text }) => text).join('')).toBe(name)
  expect(new Set(columns.map(({ x }) => x)).size).toBe(2)
  expect(columns[0].x).toBeGreaterThan(columns[columns.length - 1].x)
  expect(Math.min(...columns.map(({ font }) => font.size))).toBeGreaterThanOrEqual(7.5)

  // A mark stays with the words that it ends, and an English word is in one piece.
  for (const [name, first] of [
    ['《三字经》开头', '︽三字经︾'],
    ['我是无名之辈！你是谁？', '我是无名之辈！'],
    ['Python 之禅', 'Python'],
  ]) {
    // A thin book has no room for two columns, so this is a thick one.
    const [, , book] = layout(books(20, () => name)).ops.filter((op) => op.type === 'group')
    const ofBook = flat([book]).filter((op): op is TextOp => op.type === 'text')
    const inFirst = ofBook.filter(({ x }) => x === ofBook[0].x).map(({ text }) => text)
    expect(inFirst.join('')).toBe(first)
  }

  // Marks stand sideways, and a title that is too long says so.
  const long = flat(layout(books(20, () => '《一个名字特别特别长的英文文章的中文标题》以及它的第二部分')).ops)
  const texts = long.filter((op): op is TextOp => op.type === 'text').map(({ text }) => text)
  expect(texts).toContain('︽')
  expect(texts).toContain('︙')
  expect(texts).not.toContain('《')
})

test('the levels of the days, the chapters and the pauses change where the page says', () => {
  expect([0, 1, 139, 140, 349, 350, 699, 700].map((letters) => getDayLevel({ letters }))).toEqual([0, 1, 1, 2, 2, 3, 3, 4])
  // A day with cards only is a day too.
  expect([undefined, { letters: 0, answers: 1 }, { letters: 0, answers: 20 }].map(getDayLevel)).toEqual([0, 1, 2])
  expect([0, 0.64, 0.65, 0.84, 0.85, 1].map(getChapterLevel)).toEqual([0, 0, 1, 1, 2, 2])
  expect(isPause(401, 200)).toBe(true)
  expect(isPause(400, 100)).toBe(false)
  expect(isPause(600, 300)).toBe(false)
})

test('the fonts have every character of the texts that are always on the pictures', () => {
  const coverage: Record<string, string> = JSON.parse(readFileSync('src/components/ShareCard/fonts/coverage.json', 'utf-8'))
  const missing = (font: string, texts: string[]) =>
    Array.from(new Set(texts.join('').replace(/\{\{\w+\}\}/g, ''))).filter((letter) => !coverage[font].includes(letter))
  for (const language of ['zh', 'en']) {
    const texts = JSON.parse(readFileSync(`src/locales/${language}/translation.json`, 'utf-8')).analysis.share
    const { words, sentences, days, hours, dict, key, mix, pauses, books } = texts
    expect(
      missing('share-sans-700', [
        ...[words, sentences, days, books].map(({ unit, unit_one = '', unit_other = '' }) => unit ?? unit_one + unit_other),
        ...hours.title,
        ...Object.values<string>(hours.parts),
        dict.done_one ?? '',
        dict.done_other,
        dict.finished,
        key.title,
        ...mix.title,
        ...pauses.title,
      ]),
    ).toEqual([])
    expect(
      missing('share-sans-400', [
        ...Object.values<string>(texts.names),
        texts.fingers,
        ...[words, sentences, days, hours, texts.speed, key, mix, books].map(({ note }) => note),
        words.remembered,
        sentences.remembered,
        books.recent,
        days.month,
        dict.of,
        dict.all,
        // Of a date.
        '年月日',
      ]),
    ).toEqual([])
  }
})

test('the fonts have every character of the review of the year', () => {
  const coverage: Record<string, string> = JSON.parse(readFileSync('src/components/ShareCard/fonts/coverage.json', 'utf-8'))
  for (const language of ['zh', 'en']) {
    const { analysis, yearReview } = JSON.parse(readFileSync(`src/locales/${language}/translation.json`, 'utf-8'))
    const { words, sentences, days } = analysis.share
    const texts = [
      ...Object.values<string>(yearReview.pictures),
      ...Object.values<string>(yearReview.summary),
      ...[words, sentences, days].flatMap(({ unit_one = '', unit_other }) => [unit_one, unit_other]),
      // Of the hours, and the names of the pictures in the topics.
      analysis.totals.hours,
      analysis.totals.minutes,
      ...Object.values<string>(analysis.share.names),
    ]
    expect(texts.every((text) => typeof text === 'string')).toBe(true)
    const letters = texts.join('').replace(/\{\{\w+\}\}/g, '')
    expect(Array.from(letters).filter((letter) => !coverage['share-sans-400'].includes(letter))).toEqual([])
  }
})
