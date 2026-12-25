/**
 * The share pictures of the statistics. Each says one thing, and its illustration is the data of the user.
 * Only the places and colours are here. `getPosters.ts` takes the numbers and texts from the statistics.
 */
import type { Card, Font, Measure, Op, Point } from '@/components/ShareCard/layout'
import { CARD_WIDTH, FOOT_TOP, MARGIN, fitText, layoutFoot } from '@/components/ShareCard/layout'

type Base = {
  /** The small text at the top left. */
  topic: string
  /** What the picture says, for those who do not see it. */
  summary: string
}
/** A large number with what it counts, and a line below. */
type Figure = { value: string; unit: string; note: string }
/** One or two short lines, and a smaller one below. */
type Title = { title: string[]; note?: string }

export type DotsPoster = Base & Figure & { kind: 'words' | 'sentences'; stages: (0 | 1 | 2)[] }
export type DaysPoster = Base &
  Figure & {
    kind: 'days'
    /** Oldest first. `offset` is how many days of the first week belong to the month before. */
    months: { name: string; offset: number; levels: (0 | 1 | 2 | 3 | 4)[]; futureFrom: number }[]
  }
export type HoursPoster = Base & Title & { kind: 'hours'; counts: number[]; start: number; end: number }
export type SpeedPoster = Base & Figure & { kind: 'speed'; speeds: number[]; first: number; recent: number }
export type DictPoster = Base & { kind: 'dict'; name: string; status: string; note: string; levels: (undefined | 0 | 1 | 2)[] }
export type KeyPoster = Base & Title & { kind: 'key'; letter: string }
export type MixPoster = Base & Title & { kind: 'mix'; expected: string; typed: string }
export type PausesPoster = Base &
  Title & {
    kind: 'pauses'
    /** The parts of each word between the pauses, and how long these are in milliseconds. */
    words: { parts: string[]; pauses: number[] }[]
  }
export type BooksPoster = Base &
  Figure & {
    kind: 'books'
    /** Oldest first. A text that the user pasted has no name here, because it can be private. */
    books: { name: string; lineCount: number }[]
  }
export type YearPoster = Base & {
  kind: 'year'
  /** The level of each of the 365 days, and the first day that has not come yet. */
  levels: (0 | 1 | 2 | 3 | 4)[]
  futureFrom: number
  note: string
  /** Up to three. */
  figures: { value: string; unit: string }[]
  /** The dictionary with the most practice. */
  most?: { label: string; name: string }
}
/** The ones that the page of the statistics offers. */
export type SharePoster =
  | DotsPoster
  | DaysPoster
  | HoursPoster
  | SpeedPoster
  | DictPoster
  | KeyPoster
  | MixPoster
  | PausesPoster
  | BooksPoster
export type Poster = SharePoster | YearPoster
export type PosterKind = Poster['kind']

type Colors = { background: string; ink: string; sub: string }

const COLORS: Record<Exclude<PosterKind, 'hours'>, Colors> = {
  year: { background: '#d9351e', ink: '#fff6e6', sub: '#ffc9b0' },
  words: { background: '#211e55', ink: '#ffffff', sub: '#b3b0e6' },
  sentences: { background: '#0f3d3e', ink: '#ffffff', sub: '#a3cdc9' },
  days: { background: '#ffeee4', ink: '#3b1a10', sub: '#8f5f4d' },
  speed: { background: '#4a40e0', ink: '#ffffff', sub: '#cfccff' },
  key: { background: '#ffd34f', ink: '#2a2005', sub: '#6f5a10' },
  mix: { background: '#ffc9d6', ink: '#3b0f1d', sub: '#87485c' },
  pauses: { background: '#f4f2ec', ink: '#1d1b16', sub: '#6f6a5e' },
  dict: { background: '#dff1e4', ink: '#10331f', sub: '#4c705a' },
  books: { background: '#e9e2f7', ink: '#26173f', sub: '#695984' },
}
/** The clock has the light of its hours. */
const HOUR_COLORS = {
  night: { background: '#10172f', ink: '#fff6dc', sub: '#98a1c4', on: '#ffd34f', off: '#33406f' },
  noon: { background: '#ffd95e', ink: '#2c2306', sub: '#6f5c17', on: '#e0461a', off: '#e9b92f' },
  morning: { background: '#ffd9cf', ink: '#3a1b22', sub: '#87555d', on: '#e14f5e', off: '#f3b3a6' },
}
const getHourColors = (start: number) => HOUR_COLORS[start >= 17 || start < 4 ? 'night' : start >= 10 ? 'noon' : 'morning']

const DOT_COLORS = {
  words: { stages: ['#4b479b', '#a9a6ff', '#ffffff'], glow: 'rgba(190, 186, 255, 0.28)' },
  sentences: { stages: ['#2b6363', '#7fd6cb', '#ffffff'], glow: 'rgba(160, 240, 230, 0.25)' },
}
/** A word that is remembered better is also larger, as a part of its space. */
const DOT_SIZES = [0.27, 0.36, 0.44]
const DAY_COLORS = ['#fbd9c8', '#ffb491', '#ff8a5c', '#f2592a', '#b5330c']
const CHAPTER_COLORS = ['#86cba0', '#3fa56a', '#13693a']
const NO_CHAPTER = '#c9e3d1'
const ORANGE = '#f2592a'
/** The cover and the title of the books. */
const BOOK_COLORS = [
  ['#5a4ff0', '#ffffff'],
  ['#ffd34f', '#3d2f05'],
  ['#f2592a', '#ffffff'],
  ['#13693a', '#ffffff'],
  ['#26173f', '#ffffff'],
  ['#ff9db4', '#4a1022'],
  ['#8fc7ff', '#0d2c4d'],
  ['#fffaf0', '#3a3126'],
]

const ROOM = CARD_WIDTH - 2 * MARGIN
/** The illustration ends here. */
const BOTTOM = FOOT_TOP - 24

const TOPIC: Font = { family: 'sans', size: 10.5, weight: 400, spacing: 0.02 }
const NOTE: Font = { family: 'sans', size: 12.5, weight: 400 }
const TITLE: Font = { family: 'sans', size: 29, weight: 700, spacing: 0.005 }
const UNIT: Font = { family: 'sans', size: 21, weight: 700 }
const FIGURE: Font = { family: 'number', size: 76, weight: 800, spacing: -0.035 }

/** The same font, as much smaller as the text needs to fit. */
function shrink(text: string, font: Font, room: number, measure: Measure): Font {
  const { width } = measure(text, font)
  return width <= room ? font : { ...font, size: Math.floor((font.size * room * 10) / width) / 10 }
}

const label = (text: string, x: number, y: number, font: Font, color: string, align?: 'center' | 'right'): Op => ({
  type: 'text',
  text,
  x,
  y,
  font,
  color,
  align,
})

const note = (text: string, y: number, { sub }: Colors, measure: Measure) => label(text, MARGIN, y, shrink(text, NOTE, ROOM, measure), sub)

/** The large number stands on the line at 112, and the note at 140. */
function layoutFigure({ value, unit, note: text }: Figure, colors: Colors, measure: Measure): Op[] {
  const unitWidth = measure(unit, UNIT).width + 7
  const font = shrink(value, value.length > 5 ? { ...FIGURE, size: 64 } : FIGURE, ROOM + 3 - unitWidth, measure)
  return [
    label(value, MARGIN - 3, 112, font, colors.ink),
    label(unit, MARGIN - 3 + measure(value, font).width + 7, 111, UNIT, colors.ink),
    note(text, 140, colors, measure),
  ]
}

function layoutTitle({ title, note: text }: Title, colors: Colors, measure: Measure): Op[] {
  // The lines of one title are of one size.
  const size = Math.min(...title.map((line) => shrink(line, TITLE, ROOM, measure).size))
  return [
    ...title.map((line, index) => label(line, MARGIN - 1, 82 + index * 39, { ...TITLE, size }, colors.ink)),
    ...(text ? [note(text, 71 + title.length * 39, colors, measure)] : []),
  ]
}

/** The largest squares, `largest` at most, with which `count` of them fill the width and end above the foot. */
function getGrid(count: number, top: number, largest: number) {
  let columns = Math.ceil(ROOM / largest)
  while (Math.ceil(count / columns) * (ROOM / columns) > BOTTOM - top) columns++
  return { columns, size: ROOM / columns }
}

/** One dot for each word, as on the page. The ones that are remembered shine. */
function layoutDots({ kind, stages }: DotsPoster): Op[] {
  const top = 168
  const { columns, size } = getGrid(stages.length, top, 44)
  const points: Point[][] = [[], [], []]
  stages.forEach((stage, index) =>
    points[stage].push([MARGIN + ((index % columns) + 0.5) * size, top + (Math.floor(index / columns) + 0.5) * size]),
  )
  const { stages: colors, glow } = DOT_COLORS[kind]
  return [
    // Around large dots a glow would touch the next ones.
    ...(size < 9 ? [{ type: 'dots', points: points[2], radius: size * 0.95, color: glow } as Op] : []),
    ...points.map((points, stage): Op => ({ type: 'dots', points, radius: size * DOT_SIZES[stage], color: colors[stage] })),
  ]
}

/** The months as pages of a calendar. The fewer there are, the larger they get. */
function layoutDays({ months }: DaysPoster, { sub }: Colors): Op[] {
  const top = 180
  const columns = months.length === 1 ? 1 : months.length <= 4 ? 2 : months.length <= 9 ? 3 : 4
  const rows = Math.ceil(months.length / columns)
  const pitch = 224 / rows
  const gap = 20
  const cell = Math.min((ROOM - (columns - 1) * gap) / columns / 7, (pitch - 20) / 6 + (rows > 1 ? 0.6 : 0), 36)
  const step = columns === 1 ? 0 : (ROOM - 7 * cell) / (columns - 1)
  return months.flatMap(({ name, offset, levels, futureFrom }, index) => {
    const left = MARGIN + (index % columns) * step
    const monthTop = top + Math.floor(index / columns) * pitch
    return [
      label(name, left, monthTop - 6, { family: 'sans', size: 9.5, weight: 400 }, sub),
      ...levels.map(
        (level, day): Op => ({
          type: 'box',
          x: left + ((day + offset) % 7) * cell,
          y: monthTop + Math.floor((day + offset) / 7) * cell,
          width: cell * 0.82,
          height: cell * 0.82,
          radius: cell * 0.2,
          // The days to come are there, but fainter.
          color: day >= futureFrom ? '#fde6da' : DAY_COLORS[level],
        }),
      ),
    ]
  })
}

/** A clock of 24 hours, with midnight at the top. */
function layoutHours({ counts, start, end }: HoursPoster): Op[] {
  const { sub, on, off } = getHourColors(start)
  const [x, y, inner, outer] = [CARD_WIDTH / 2, 282, 40, 107]
  const max = Math.max(...counts, 1)
  return [
    ...counts.map(
      (count, hour): Op => ({
        type: 'sector',
        x,
        y,
        inner,
        // Hours without practice are there too, as the edge of the clock.
        outer: inner + 5 + (outer - inner - 5) * Math.sqrt(count / max),
        from: hour / 24 + 0.0045,
        to: (hour + 1) / 24 - 0.0045,
        color: hour >= start && hour < end ? on : off,
      }),
    ),
    ...[0, 6, 12, 18].map((hour) => {
      const angle = (hour / 24) * 2 * Math.PI
      const font: Font = { family: 'number', size: 11, weight: 600 }
      return label(`${hour}`, x + Math.sin(angle) * 27, y - Math.cos(angle) * 27 + 4, font, sub, 'center')
    }),
  ]
}

function layoutSpeed({ speeds, first, recent }: SpeedPoster, { ink, sub }: Colors): Op[] {
  // Each week with the ones around it, so that the line shows the way and not every shake.
  const reach = Math.max(1, Math.round(speeds.length / 24))
  const smooth = speeds.map((_, index) => {
    const around = speeds.slice(Math.max(0, index - reach), index + reach + 1)
    return around.reduce((sum, speed) => sum + speed, 0) / around.length
  })
  const min = Math.min(...smooth)
  const range = Math.max(...smooth) - min || 1
  const points = smooth.map(
    (speed, index): Point => [(index / Math.max(1, smooth.length - 1)) * (CARD_WIDTH - 62), 352 - ((speed - min) / range) * 112],
  )
  const last = points[points.length - 1]
  const firstTop = Math.min(...points.filter(([x], index) => x < MARGIN + 34 || index < 2).map(([, y]) => y))
  return [
    { type: 'curve', points, lineWidth: 4, color: ink, fade: 'rgba(255, 255, 255, 0.26)', fadeTo: 396 },
    { type: 'dots', points: [last], radius: 8, color: '#ffd34f' },
    label(`${first}`, MARGIN, firstTop - 14, { family: 'number', size: 22, weight: 700 }, sub),
    label(`${recent}`, last[0], last[1] - 20, { family: 'number', size: 30, weight: 800 }, ink, 'center'),
  ]
}

/** One square for each chapter, as on the page. */
function layoutDict({ name, status, note: text, levels }: DictPoster, colors: Colors, measure: Measure): Op[] {
  const top = 164
  const { columns, size } = getGrid(levels.length, top, 50)
  const nameFont: Font = { family: 'number', size: 52, weight: 800, spacing: -0.02 }
  const fitted = shrink(name, nameFont, ROOM, measure)
  // Below this size, a very long name is cut instead.
  const font = fitted.size < 20 ? { ...nameFont, size: 20 } : fitted
  const noteFont = shrink(text, NOTE, ROOM - 12 - measure(status, UNIT).width, measure)
  return [
    label(fitText(name, font, ROOM, measure), MARGIN - 2, 102, font, colors.ink),
    label(status, MARGIN, 139, UNIT, colors.ink),
    label(text, CARD_WIDTH - MARGIN, 139, noteFont, colors.sub, 'right'),
    ...levels.map(
      (level, index): Op => ({
        type: 'box',
        x: MARGIN + (index % columns) * size,
        y: top + Math.floor(index / columns) * size,
        width: size * 0.84,
        height: size * 0.84,
        radius: size * 0.2,
        color: level === undefined ? NO_CHAPTER : CHAPTER_COLORS[level],
      }),
    ),
  ]
}

/** A keycap in its own square of space. A pressed one is lower. */
function layoutKey(letter: string, x: number, y: number, size: number, [face, side, ink]: string[], isPressed = false): Op[] {
  const depth = size * (isPressed ? 0.06 : 0.13)
  const top = y + size * 0.13 - depth
  const middle = x + size / 2
  const height = size * 0.87
  const baseline = top + size * 0.6
  /** Without serifs, a capital I is only a line. */
  const letterOps: Op[] =
    letter === 'I'
      ? [
          [0.23, 0.28, 0.065],
          [0.09, 0.28, 0.33],
          [0.23, 0.545, 0.065],
        ].map(([width, from, height]) => ({
          type: 'box',
          x: middle - (width * size) / 2,
          y: top + from * size,
          width: width * size,
          height: height * size,
          radius: size * 0.012,
          color: ink,
        }))
      : [label(letter, middle, baseline, { family: 'number', size: size * 0.46, weight: 700 }, ink, 'center')]
  return [
    { type: 'box', x, y: top + depth, width: size, height, radius: size * 0.2, color: side },
    { type: 'box', x, y: top, width: size, height, radius: size * 0.2, color: face },
    ...letterOps,
  ]
}

const KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']
/** How far the rows of a keyboard are moved to the right, as a part of a key. */
const ROW_OFFSETS = [0, 0.27, 0.76]

/** A part of the keyboard around the key. */
function layoutKeyboard({ letter }: KeyPoster): Op[] {
  const size = 92
  const [clipTop, clipHeight] = [134, FOOT_TOP - 18 - 134]
  const row = Math.max(
    0,
    KEY_ROWS.findIndex((keys) => keys.includes(letter)),
  )
  const index = KEY_ROWS[row].indexOf(letter)
  // The key is in the middle, unless the keyboard ends beside it.
  const leftmost = 20 + (index + ROW_OFFSETS[row]) * size
  const rightmost = CARD_WIDTH - 20 - (KEY_ROWS[row].length - index) * size
  const keyLeft = Math.max(Math.min((CARD_WIDTH - size) / 2, leftmost), rightmost)
  const keyTop = [168, 214, 262][row]
  const keys = KEY_ROWS.flatMap((letters, otherRow) =>
    Array.from(letters).flatMap((other, otherIndex) => {
      const x = keyLeft + (otherIndex + ROW_OFFSETS[otherRow] - index - ROW_OFFSETS[row]) * size
      const y = keyTop + (otherRow - row) * size
      if (x <= -size || x >= CARD_WIDTH || y <= clipTop - size || y >= clipTop + clipHeight) return []
      const colors = other === letter ? ['#5a4ff0', '#372eb0', '#ffffff'] : ['#fff3c9', '#e3b52e', '#7a6414']
      return layoutKey(other, x + 4, y + 4, size - 8, colors, other === letter)
    }),
  )
  return [{ type: 'group', x: 0, y: 0, clip: { x: 0, y: clipTop, width: CARD_WIDTH, height: clipHeight }, ops: keys }]
}

const layoutMix = ({ expected, typed }: MixPoster): Op[] => [
  { type: 'group', x: 116, y: 290, angle: -0.1, ops: layoutKey(expected, -60, -60, 120, ['#ffffff', '#eb9db1', '#d2748d']) },
  { type: 'group', x: 244, y: 302, angle: 0.07, ops: layoutKey(typed, -60, -60, 120, ['#f0406f', '#b31b46', '#ffffff'], true) },
]

/** The longer the line in a word, the longer the pause. */
function layoutPauses({ words }: PausesPoster, { ink }: Colors, measure: Measure): Op[] {
  /** The space on both sides of a line, and the shortest line. */
  const [space, shortest] = [7, 10]
  const base: Font = { family: 'number', size: 33, weight: 600 }
  const getWidth = (parts: string[], font: Font) => parts.reduce((sum, part) => sum + measure(part, font).width, 0)
  // All words are of one size, in which the longest one still has room for its pauses.
  const size = Math.min(
    base.size,
    ...words.map(({ parts, pauses }) => (base.size * (ROOM - pauses.length * (2 * space + shortest))) / Math.max(1, getWidth(parts, base))),
  )
  const font = { ...base, size }
  return words.flatMap(({ parts, pauses }, index) => {
    const y = 190 + index * 45
    const room = ROOM - getWidth(parts, font) - pauses.length * 2 * space
    const wanted = pauses.reduce((sum, pause) => sum + pause / 9, 0)
    const scale = Math.min(1, room / Math.max(1, wanted))
    let x = MARGIN
    return parts.flatMap((part, place): Op[] => {
      const ops: Op[] = [label(part, x, y, font, ink)]
      x += measure(part, font).width
      if (place < pauses.length) {
        const width = (pauses[place] / 9) * scale
        ops.push({ type: 'box', x: x + space, y: y - 0.38 * size, width, height: 5, radius: Math.min(2.5, width / 2), color: ORANGE })
        x += width + 2 * space
      }
      return ops
    })
  })
}

/** More books than this would be too thin for their titles. */
export const MAX_BOOKS = 20
const BOOKS_IN_ROW = 10
const CJK = /[\u2e80-\u9fff\uff00-\uffef]/
/** Stands sideways when the text goes down. */
const VERTICAL: Record<string, string> = { '《': '︽', '》': '︾', '“': '﹁', '”': '﹂', '（': '︵', '）': '︶', '…': '︙' }

const CLOSING = '》”）…，。：；、！？·'
/** From one letter of a Chinese title down to the next, as a part of its size. */
const LINE = 1.2

/** The title on the back of a book: Chinese from top to bottom, and other text turned to the side. */
function layoutBookTitle(name: string, width: number, height: number, color: string, measure: Measure): Op[] {
  const [top, bottom] = [16, 15]
  const room = height - top - bottom
  if (!name) return []
  if (!CJK.test(name)) {
    const font: Font = { family: 'name', size: Math.min(12.5, width * 0.46), weight: 500 }
    const shown = fitText(name, font, room, measure)
    return [{ type: 'group', x: width / 2, y: top - height, angle: Math.PI / 2, ops: [label(shown, 0, font.size * 0.35, font, color)] }]
  }
  const letters = Array.from(name).filter((letter) => letter !== ' ')
  // The two columns are of about the same length. The second one does not start inside an English word, or with a mark that ends something.
  let half = Math.ceil(letters.length / 2)
  while (/^[a-z]{2}$/i.test(letters.slice(half - 1, half + 1).join(''))) half++
  if (CLOSING.includes(letters[half])) half++
  const oneColumn = Math.min(15, width * 0.52, room / letters.length / LINE)
  const twoColumns = Math.min(11, width * 0.42, room / half / LINE)
  // A long title is easier to read in two columns than in tiny letters. Chinese ones go from right to left.
  const columns = oneColumn < 9.5 && twoColumns > oneColumn ? 2 : 1
  const size = Math.max(7.5, columns === 2 ? twoColumns : oneColumn)
  const inColumn = Math.floor(room / (size * LINE) + 0.01)
  const count = inColumn * columns
  const shown = letters.length > count ? [...letters.slice(0, count - 1), '…'] : letters
  const perColumn = columns === 2 ? Math.min(half, inColumn) : shown.length
  return shown.map((letter, index) =>
    label(
      VERTICAL[letter] ?? letter,
      width / 2 + (columns === 2 ? (index < perColumn ? 0.54 : -0.54) * size : 0),
      top - height + ((index < perColumn ? index : index - perColumn) + 0.88) * size * LINE,
      { family: 'name', size, weight: 500 },
      color,
      'center',
    ),
  )
}

function layoutBooks({ books }: BooksPoster, measure: Measure): Op[] {
  const rows = books.length > BOOKS_IN_ROW ? 2 : 1
  const inRow = Math.ceil(books.length / rows)
  return Array.from({ length: rows }, (_, row) => {
    const shown = books.slice(row * inRow, (row + 1) * inRow)
    const floor = BOTTOM - (rows - 1 - row) * 112
    const room = rows === 1 ? 200 : 97
    // A longer text is a thicker book.
    const widths = shown.map(({ lineCount }) => Math.min(1.45, 0.78 + lineCount / 40))
    const unit = Math.min(rows === 1 ? 38 : 32, 288 / widths.reduce((sum, width) => sum + width, 0))
    let x = MARGIN
    const spines = shown.map(({ name, lineCount }, index): Op => {
      const width = widths[index] * unit - 1.6
      const [cover, ink] = BOOK_COLORS[(index + row * 3) % BOOK_COLORS.length]
      const letters = CJK.test(name) ? Array.from(name).length : 0
      const wanted = room * (0.68 + ((lineCount * 7 + index * 5) % 9) / 28)
      const height = Math.min(room, Math.max(wanted, letters * Math.min(15, width * 0.52) * LINE + 33))
      // The last one leans on the others, if there is room for it.
      const angle = 0.13
      const isLeaning = shown.length > 3 && index === shown.length - 1 && x + height * angle + width < CARD_WIDTH - 14
      const spine: Op = {
        type: 'group',
        x: isLeaning ? x + height * angle : x,
        y: isLeaning ? floor - width * angle : floor,
        angle: isLeaning ? -angle : 0,
        ops: [
          { type: 'box', x: 0, y: -height, width, height, radius: 2.5, color: cover },
          { type: 'box', x: 0, y: 9 - height, width, height: 1.4, radius: 0, color: `${ink}59` },
          { type: 'box', x: 0, y: -10.5, width, height: 1.4, radius: 0, color: `${ink}59` },
          ...layoutBookTitle(name, width, height, ink, measure),
        ],
      }
      x += width + 1.6
      return spine
    })
    const shelf: Op = { type: 'box', x: MARGIN - 8, y: floor, width: ROOM + 16, height: 3, radius: 1.5, color: '#c9bde4' }
    return [...spines, shelf]
  }).flat()
}

/** Exactly 365 squares, one for each day of the year. */
const YEAR_2026 = [
  '.######.....####.....######.....####..',
  '########...######...########...######.',
  '########..########..########..########',
  '###..###..###..###..###..###..###..###',
  '.....###..###..###.......###..###..###',
  '.....###..###..###.......###..###.....',
  '.....###..###..###.......###..########',
  '########..###..###..########..########',
  '########..###..###..########..########',
  '########..###..###..########..###..###',
  '###.......###..###..###.......###..###',
  '###.......###..###..###.......###..###',
  '########..########..########..########',
  '########...######...########...######.',
  '########....####....########....####..',
]
export const YEAR_COLORS = ['#b72a16', '#ff9166', '#ffbc8c', '#ffdcae', '#fff6e0']

/** The column and the row of the square of each day. They go down each column, and from the left to the right. */
export const getYearCells = (): [x: number, y: number][] =>
  Array.from(YEAR_2026[0], (_, x) => YEAR_2026.flatMap((row, y): [number, number][] => (row[x] === '#' ? [[x, y]] : []))).flat()

/** The days to come are there, but fainter. */
const YEAR_TO_COME = '#c42f1a'

function layoutYear({ levels, futureFrom, note, figures, most }: YearPoster, colors: Colors, measure: Measure): Op[] {
  const size = ROOM / YEAR_2026[0].length
  const top = 72
  const ops: Op[] = getYearCells().map(([x, y], day) => ({
    type: 'box',
    x: MARGIN + x * size,
    y: top + y * size,
    width: size * 0.84,
    height: size * 0.84,
    radius: size * 0.2,
    color: day >= futureFrom ? YEAR_TO_COME : YEAR_COLORS[levels[day]],
  }))
  const value: Font = { family: 'number', size: 36, weight: 800, spacing: -0.02 }
  const small: Font = { family: 'sans', size: 12, weight: 400 }
  ops.push(label(note, MARGIN, top + YEAR_2026.length * size + 21, { ...NOTE, size: 11 }, colors.sub))
  const column = ROOM / figures.length
  figures.forEach((figure, index) => {
    const x = MARGIN + index * column
    ops.push(label(figure.value, x - 1, 290, shrink(figure.value, value, column - 14, measure), colors.ink))
    ops.push(label(figure.unit, x, 311, small, colors.sub))
  })
  if (most) {
    const labelWidth = measure(most.label, small).width
    const font: Font = { family: 'number', size: 17, weight: 700 }
    ops.push(label(most.label, MARGIN, 359, small, colors.sub))
    ops.push(label(fitText(most.name, font, ROOM - labelWidth - 9, measure), MARGIN + labelWidth + 9, 359.5, font, colors.ink))
  }
  return ops
}

function layoutContent(poster: Poster, colors: Colors, measure: Measure): Op[] {
  switch (poster.kind) {
    case 'year':
      return layoutYear(poster, colors, measure)
    case 'words':
    case 'sentences':
      return [...layoutFigure(poster, colors, measure), ...layoutDots(poster)]
    case 'days':
      return [...layoutFigure(poster, colors, measure), ...layoutDays(poster, colors)]
    case 'speed':
      return [...layoutFigure(poster, colors, measure), ...layoutSpeed(poster, colors)]
    case 'books':
      return [...layoutFigure(poster, colors, measure), ...layoutBooks(poster, measure)]
    case 'hours':
      return [...layoutTitle(poster, colors, measure), ...layoutHours(poster)]
    case 'key':
      return [...layoutTitle(poster, colors, measure), ...layoutKeyboard(poster)]
    case 'mix':
      return [...layoutTitle(poster, colors, measure), ...layoutMix(poster)]
    case 'pauses':
      return [...layoutTitle(poster, colors, measure), ...layoutPauses(poster, colors, measure)]
    case 'dict':
      return layoutDict(poster, colors, measure)
  }
}

export const getPosterGround = (kind: Exclude<PosterKind, 'hours'>) => COLORS[kind].background

/** The colours of the ground, of the text and of the smaller text. */
export function getPosterColors(poster: Poster): Colors {
  const { background, ink, sub }: Colors = poster.kind === 'hours' ? getHourColors(poster.start) : COLORS[poster.kind]
  return { background, ink, sub }
}

export function layoutPoster(poster: Poster, { date, slogan }: { date: string; slogan: string }, measure: Measure): Card {
  const colors = getPosterColors(poster)
  const { background, sub } = colors
  return {
    background,
    ops: [
      label(poster.topic, MARGIN, 41, TOPIC, sub),
      label(date, CARD_WIDTH - MARGIN, 41, TOPIC, sub, 'right'),
      ...layoutContent(poster, colors, measure),
      ...layoutFoot(slogan, colors, measure),
    ],
  }
}
