/**
 * Where everything goes on the share picture. The picture is drawn on a canvas, so that the saved file
 * is the same in every browser and for every screen. Sizes are in the pixels of a card of 360 by 480.
 */
export const CARD_WIDTH = 360
export const CARD_HEIGHT = 480

export type CardStyle = 'number' | 'idiom' | 'days' | 'words' | 'quote'

export type CardData = {
  /** The dictionary or the article. */
  name: string
  /** The chapter, or what else of it was practiced. */
  part?: string
  date: string
  wpm: number
  accuracy: number
  time: string
  /** Four characters for the keycaps, and what they say about the typing. */
  idiom: { word: string; sentence: string }
  /** Which of the nine illustrations, from 1. */
  picture: number
  /** How to say the days of practice, as "12 days in a row". */
  heading: string
  /** Whether there was practice on each of the last 28 days. Today is the last. */
  recentDays: boolean[]
  /** Of today. Monday is 0. */
  weekday: number
  words?: string[]
  quote?: { lines: string[]; title: string; author: string }
  labels: { accuracy: string; time: string; article: string; slogan: string }
}

export type FontFamily = 'number' | 'sans' | 'name' | 'serif' | 'mono'

export type Font = {
  family: FontFamily
  size: number
  weight: number
  isItalic?: boolean
  /** Between letters, as a part of the size. */
  spacing?: number
  /** After each space, in pixels. */
  wordSpacing?: number
}

export type Measure = (text: string, font: Font) => { width: number; ascent: number; descent: number }

export type Point = [x: number, y: number]

export type Op =
  | { type: 'text'; text: string; x: number; y: number; font: Font; color: string; align?: 'center' | 'right'; opacity?: number }
  | { type: 'image'; image: 'picture' | 'logo' | 'key'; x: number; y: number; width: number; height: number }
  | { type: 'box'; x: number; y: number; width: number; height: number; radius: number; color: string }
  | { type: 'ring'; x: number; y: number; width: number; height: number; radius: number; lineWidth: number; color: string }
  | { type: 'code'; x: number; y: number; size: number }
  /** Many points of one colour, as one path. */
  | { type: 'dots'; points: Point[]; radius: number; color: string }
  /** A piece of a ring. The angles go clockwise from the top, and a whole turn is 1. */
  | { type: 'sector'; x: number; y: number; inner: number; outer: number; from: number; to: number; color: string }
  /** A smooth line through the points. The ground below it fades out down to `fadeTo`. */
  | { type: 'curve'; points: Point[]; lineWidth: number; color: string; fade: string; fadeTo: number }
  /** Drawn with its own origin, turned by `angle` in radians, and cut off outside of `clip`. */
  | { type: 'group'; x: number; y: number; angle?: number; clip?: { x: number; y: number; width: number; height: number }; ops: Op[] }

export type Card = { background: string; ops: Op[] }

type Colors = { background: string; ink: string; sub: string; accent: string; cell: string }

const LILAC = '#f3f2ff'
/** The ground takes the colour of the illustration. Two of them look best on the lilac. */
const GROUNDS: Record<number, string> = {
  1: '#ffede8',
  2: '#e8f1fb',
  3: '#e6f3ec',
  4: '#fff4d9',
  6: '#fff3d6',
  7: '#e9f3e4',
  9: '#e7f2f7',
}

function getColors(style: CardStyle, isDark: boolean, picture: number): Colors {
  if (style === 'days') {
    return isDark
      ? { background: '#0f2a2e', ink: '#e9f5ef', sub: '#86a89f', accent: '#6fd3bf', cell: '#1f4649' }
      : { background: '#e9f4ee', ink: '#14342f', sub: '#6a877f', accent: '#1f8a7d', cell: '#cde4da' }
  }
  if (style === 'words') {
    return isDark
      ? { background: '#1e1e22', ink: '#f1f1f4', sub: '#9b9ba4', accent: '#a5a2ff', cell: '#302e55' }
      : { background: '#f7f7fb', ink: '#1b1a2e', sub: '#7b7a8c', accent: '#4f46e5', cell: '#dddbf6' }
  }
  if (style === 'quote') {
    return isDark
      ? { background: '#201b16', ink: '#f6efe4', sub: '#a99d8d', accent: '#a5a2ff', cell: '#302e55' }
      : { background: '#fbf3e6', ink: '#2a2118', sub: '#8b7e6e', accent: '#4f46e5', cell: '#dddbf6' }
  }
  if (isDark) return { background: '#1a1930', ink: '#f3f2fb', sub: '#9a98b6', accent: '#a5a2ff', cell: '#302e55' }
  // On a coloured ground, the purple of the site would fight with it, so the number is as dark as the text.
  return { background: GROUNDS[picture] ?? LILAC, ink: '#1b1a2e', sub: 'rgba(27, 26, 46, 0.56)', accent: '#1b1a2e', cell: '#dddbf6' }
}

export const MARGIN = 30
/** The feet of the illustration stand here, as far above the name of the site as the margin is wide. */
const GROUND_LINE = 376
/** The illustrations are 558 by 366. */
const PICTURE_RATIO = 366 / 558
/** These two are cut off at the right edge of their file, so they go to the edge of the card. */
const CUT_PICTURES = [7, 9]
export const FOOT_TOP = 404
const FOOT_HEIGHT = 50
const CODE_SIZE = 46
const CODE_LEFT = CARD_WIDTH - 28 - CODE_SIZE
const SITE_NAME = 'Qwerty Learner'
const SITE_ADDRESS = 'qwerty.kaiyi.cool'
/** Chinese breaks only after this, as everywhere on the site. */
const SLOGAN_FIRST_PART = '为键盘工作者设计的'
/** No line starts with one of these. */
const CLOSING = /^[，。、；：！？,.;:!?）)」』”’]/
/** The end of a part of a sentence. */
const PAUSE = /[，。、；：！？,.;:!?]$/

const META: Font = { family: 'name', size: 10.5, weight: 500, spacing: 0.02 }
const VALUE: Font = { family: 'number', size: 18, weight: 650 }
const LABEL: Font = { family: 'sans', size: 10.5, weight: 400 }
const WALL: Font = { family: 'mono', size: 14.5, weight: 400, spacing: -0.01, wordSpacing: 2 }
const QUOTE: Font = { family: 'serif', size: 22, weight: 500 }
const WALL_LINES = 5
const QUOTE_LINES = 3
/** A line of a poem can end in a comma, which is no place to stop. */
const SENTENCE_END = /[.!?]["'”’)]*$/
/** In letters. Less than this, as "Yes, sir.", does not stand on its own. */
const MIN_QUOTE = 24

/** As a browser sets one line of text: in the middle of its height. */
function getBaseline(top: number, lineHeight: number, { ascent, descent }: { ascent: number; descent: number }): number {
  return top + (lineHeight - ascent - descent) / 2 + ascent
}

/** What stands between two words when some of them are made of several words. */
const DOT = '·'
/** What does not stand before an ellipsis. */
const TRAILING_MARKS = /[\s·.,;:，。、；：]+$/

/** The text, or as much of it as fits before an ellipsis. */
export function fitText(text: string, font: Font, maxWidth: number, measure: Measure): string {
  if (measure(text, font).width <= maxWidth) return text
  const letters = Array.from(text)
  while (letters.length > 0) {
    letters.pop()
    const shorter = `${letters.join('').replace(TRAILING_MARKS, '')}…`
    if (measure(shorter, font).width <= maxWidth) return shorter
  }
  return '…'
}

/** Lines of whole words. A word that is longer than a line stays whole. */
export function wrapWords(words: string[], font: Font, maxWidth: number, measure: Measure): string[] {
  const lines: string[] = []
  for (const word of words) {
    const last = lines[lines.length - 1]
    if (last !== undefined && measure(`${last} ${word}`, font).width <= maxWidth) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}

/**
 * The words of a chapter as lines. Where some of them are phrases, a dot tells where one ends,
 * and a phrase may go on in the next line.
 */
export function wrapWordList(words: string[], font: Font, maxWidth: number, measure: Measure): string[] {
  const phrases = words.map((word) => word.trim().split(/\s+/))
  const hasPhrase = phrases.some((phrase) => phrase.length > 1)
  const units = hasPhrase
    ? phrases.flatMap((phrase, index) =>
        phrase.map((unit, place) => (place === phrase.length - 1 && index < phrases.length - 1 ? `${unit} ${DOT}` : unit)),
      )
    : words
  return wrapWords(units, font, maxWidth, measure).map((line) => fitText(line, font, maxWidth, measure))
}

/** As much of a text as fits, up to a whole word and an ellipsis. */
function fitWords(text: string, font: Font, maxWidth: number, measure: Measure): string {
  const words = text.split(' ')
  const getShorter = () => `${words.join(' ').replace(TRAILING_MARKS, '')}…`
  while (words.length > 1 && measure(getShorter(), font).width > maxWidth) words.pop()
  return fitText(getShorter(), font, maxWidth, measure)
}

function clampLines(lines: string[], maxLines: number, font: Font, maxWidth: number, measure: Measure): string[] {
  if (lines.length <= maxLines) return lines
  return [...lines.slice(0, maxLines - 1), fitWords(lines[maxLines - 1], font, maxWidth, measure)]
}

/** The first sentences that fit as a whole. Where not even one does, the start of the text. */
function wrapQuote(sentences: string[], maxWidth: number, measure: Measure): string[] {
  // Each sentence starts a line of its own, as lines of a poem do.
  const wrap = (some: string[]) => some.flatMap((sentence) => wrapWords(sentence.split(/\s+/).filter(Boolean), QUOTE, maxWidth, measure))
  const all = wrap(sentences)
  if (all.length <= QUOTE_LINES) return all
  for (let count = sentences.length - 1; count > 0; count--) {
    const whole = sentences.slice(0, count)
    const lines = wrap(whole)
    if (lines.length <= QUOTE_LINES && SENTENCE_END.test(whole[count - 1]) && whole.join(' ').length >= MIN_QUOTE) return lines
  }
  return clampLines(all, QUOTE_LINES, QUOTE, maxWidth, measure)
}

/**
 * One line where it fits, else two of about the same length, after a comma where there is one near the middle.
 * Without one, Chinese breaks between any two characters.
 */
export function balanceText(text: string, font: Font, maxWidth: number, measure: Measure): string[] {
  if (measure(text, font).width <= maxWidth) return [text]
  const units = text.match(/[\w'’-]+\s*|[^\w\s]\s*|\s+/gu) ?? [text]
  let best: [string, string] | undefined
  let bestDifference = Infinity
  for (let index = 1; index < units.length; index++) {
    const first = units.slice(0, index).join('').trim()
    const second = units.slice(index).join('').trim()
    if (CLOSING.test(second)) continue
    const [firstWidth, secondWidth] = [measure(first, font).width, measure(second, font).width]
    if (firstWidth > maxWidth) break
    const difference = Math.abs(firstWidth - secondWidth) + (PAUSE.test(first) ? 0 : maxWidth / 2)
    if (secondWidth <= maxWidth && difference < bestDifference) {
      best = [first, second]
      bestDifference = difference
    }
  }
  if (best) return best
  // Too long for two lines.
  const lines = wrapWords(
    units.map((unit) => unit.trim()),
    font,
    maxWidth,
    measure,
  )
  return clampLines(lines, 2, font, maxWidth, measure)
}

/** The name of the site, its address, slogan and code, the same on every share picture. */
export function layoutFoot(slogan: string, { ink, sub }: { ink: string; sub: string }, measure: Measure): Op[] {
  const sloganFont: Font = { family: 'sans', size: 9.5, weight: 400, spacing: 0.01 }
  const nameFont: Font = { family: 'number', size: 13.5, weight: 650 }
  const addressFont: Font = { family: 'number', size: 10, weight: 500 }
  const room = CODE_LEFT - MARGIN - 12
  const lines = slogan.startsWith(SLOGAN_FIRST_PART)
    ? [SLOGAN_FIRST_PART, slogan.slice(SLOGAN_FIRST_PART.length)]
    : clampLines(wrapWords(slogan.split(' '), sloganFont, room, measure), 3, sloganFont, room, measure)
  const blockTop = FOOT_TOP + (FOOT_HEIGHT - 25 - 14.5 * lines.length) / 2
  const text = (value: string, x: number, top: number, lineHeight: number, font: Font, color: string): Op => ({
    type: 'text',
    text: value,
    x,
    y: getBaseline(top, lineHeight, measure(value, font)),
    font,
    color,
  })
  return [
    { type: 'image', image: 'logo', x: MARGIN, y: blockTop + 0.5, width: 19, height: 19 },
    text(SITE_NAME, MARGIN + 25, blockTop, 20, nameFont, ink),
    text(SITE_ADDRESS, MARGIN + 25 + measure(SITE_NAME, nameFont).width + 11, blockTop, 20, addressFont, sub),
    ...lines.map((line, index) => text(line, MARGIN, blockTop + 25 + 14.5 * index, 14.5, sloganFont, sub)),
    { type: 'code', x: CODE_LEFT, y: FOOT_TOP + (FOOT_HEIGHT - CODE_SIZE) / 2, size: CODE_SIZE },
  ]
}

export function layoutCard(style: CardStyle, data: CardData, isDark: boolean, measure: Measure): Card {
  const colors = getColors(style, isDark, data.picture)
  const { ink, sub, accent } = colors
  const ops: Op[] = []

  const text = (
    value: string,
    x: number,
    top: number,
    lineHeight: number,
    font: Font,
    color: string,
    more: { align?: 'center' | 'right'; opacity?: number } = {},
  ) => ops.push({ type: 'text', text: value, x, y: getBaseline(top, lineHeight, measure(value, font)), font, color, ...more })

  /** Texts in different fonts on one line. Each is `[text, font, colour, gap before it]`. */
  const row = (x: number, top: number, lineHeight: number, runs: [string, Font, string, number][], hasPlainLabel = false) => {
    const sizes = runs.map(([value, font]) => measure(value, font))
    // Where the design gives the label no height of its own, its line is as high as its font.
    const y = Math.max(
      ...sizes.map((size, index) => getBaseline(top, hasPlainLabel && index > 0 ? size.ascent + size.descent : lineHeight, size)),
    )
    let left = x
    runs.forEach(([value, font, color, gap], index) => {
      left += gap
      ops.push({ type: 'text', text: value, x: left, y, font, color })
      left += sizes[index].width
    })
    return left
  }

  const top = (name: string, part: string | undefined) => {
    const dateWidth = measure(data.date, META).width
    text(data.date, CARD_WIDTH - MARGIN, 28, 16, META, sub, { align: 'right' })
    const room = CARD_WIDTH - 2 * MARGIN - 16 - dateWidth
    // The chapter stays whole, and a long name of a dictionary gives way.
    const partWidth = part ? measure(part, META).width + 8 : 0
    const shownName = fitText(name, META, room - partWidth, measure)
    text(shownName, MARGIN, 28, 16, META, sub)
    if (part) text(part, MARGIN + measure(shownName, META).width + 8, 28, 16, META, sub)
  }

  const picture = (width: number, place: 'middle' | 'right') => {
    const height = width * PICTURE_RATIO
    const x = place === 'middle' ? (CARD_WIDTH - width) / 2 : CARD_WIDTH - width - (CUT_PICTURES.includes(data.picture) ? 0 : 18)
    ops.push({ type: 'image', image: 'picture', x, y: GROUND_LINE - height, width, height })
  }

  const facts = (hasWpm: boolean): [string, string][] => [
    ...(hasWpm ? [[`${data.wpm}`, 'WPM'] as [string, string]] : []),
    [`${data.accuracy}%`, data.labels.accuracy],
    [data.time, data.labels.time],
  ]

  /** The results on one line. */
  const stats = (lineTop: number, hasWpm: boolean) => {
    let left = MARGIN
    facts(hasWpm).forEach(([value, label], index) => {
      left = row(left, lineTop, 22, [
        [value, VALUE, ink, index === 0 ? 0 : 22],
        [label, LABEL, sub, 5],
      ])
    })
  }

  const key = (letter: string, x: number, y: number, width: number, height: number, size: number, textTop: number) => {
    ops.push({ type: 'image', image: 'key', x, y, width, height })
    text(letter, x + width / 2, y + textTop, size * 1.2, { family: 'sans', size, weight: 700 }, '#ffffff', { align: 'center' })
  }
  const letters = Array.from(data.idiom.word).slice(0, 4)

  if (style === 'number') {
    top(data.name, data.part)
    const digits = `${data.wpm}`
    const size = digits.length < 3 ? 152 : digits.length === 3 ? 132 : 100
    const font: Font = { family: 'number', size, weight: 800, spacing: digits.length < 3 ? -0.045 : -0.05 }
    text(digits, 24, 50, 132, font, accent)
    text('WPM', 24 + measure(digits, font).width + 12, 146, 24, { family: 'number', size: 20, weight: 700 }, accent)
    stats(200, false)
    // Two rows of keycaps stand on the same ground as the illustration.
    letters.forEach((letter, index) => key(letter, 21 + (index % 2) * 46, 286 + Math.floor(index / 2) * 45, 52, 49, 16.5, 6))
    picture(204, 'right')
  } else if (style === 'idiom') {
    top(data.name, data.part)
    const start = (CARD_WIDTH - letters.length * 72) / 2
    letters.forEach((letter, index) => key(letter, start + index * 72 - 3, 56, 78, 73.6, 25, 8.5))
    const why: Font = { family: 'sans', size: 11.5, weight: 400 }
    balanceText(data.idiom.sentence, why, 260, measure).forEach((line, index) =>
      text(line, CARD_WIDTH / 2, 136 + index * 18, 18, why, sub, { align: 'center' }),
    )
    const value: Font = { family: 'number', size: 25, weight: 700 }
    const label: Font = { family: 'sans', size: 10, weight: 400 }
    const columns = facts(true).map(([number, name]) => ({
      number,
      name,
      width: Math.max(measure(number, value).width, measure(name, label).width),
    }))
    const gap = (CARD_WIDTH - 96 - columns.reduce((sum, { width }) => sum + width, 0)) / (columns.length - 1)
    let left = 48
    for (const { number, name, width } of columns) {
      text(number, left + width / 2, 190, 28, value, ink, { align: 'center' })
      text(name, left + width / 2, 220, 16, label, sub, { align: 'center' })
      left += width + gap
    }
    picture(182, 'middle')
  } else if (style === 'days') {
    top(data.name, data.part)
    const heading: Font = { family: 'serif', size: 42, weight: 700, spacing: 0.01 }
    const headingWidth = measure(data.heading, heading).width
    const room = CARD_WIDTH - 2 * MARGIN
    // The English one is longer.
    const fitted = headingWidth > room ? { ...heading, size: Math.floor((42 * room) / headingWidth) } : heading
    text(data.heading, 29, 58, 52, fitted, ink)
    // The last row ends today, so that the rows are weeks.
    const days = data.recentDays.slice(-(21 + data.weekday + 1))
    if (days.filter(Boolean).length < 3) {
      // A calendar with one day on it says nothing yet.
      stats(132, true)
      picture(268, 'middle')
    } else {
      const cell = (150 - 6 * 6) / 7
      days.forEach((isOn, index) => {
        const x = MARGIN + (index % 7) * (cell + 6)
        const y = 134 + Math.floor(index / 7) * (cell + 6)
        ops.push({ type: 'box', x, y, width: cell, height: cell, radius: 4, color: isOn ? accent : colors.cell })
        if (index === days.length - 1) {
          ops.push({
            type: 'ring',
            x: x - 2.75,
            y: y - 2.75,
            width: cell + 5.5,
            height: cell + 5.5,
            radius: 6.75,
            lineWidth: 1.5,
            color: accent,
          })
        }
      })
      facts(true).forEach(([value, label], index) =>
        row(
          224,
          138 + index * 30,
          22,
          [
            [value, VALUE, ink, 0],
            [label, { ...LABEL, size: 10 }, sub, 6],
          ],
          true,
        ),
      )
      picture(196, 'middle')
    }
  } else if (style === 'words') {
    top(data.name, data.part)
    const room = CARD_WIDTH - MARGIN - 26
    const lines = clampLines(wrapWordList(data.words ?? [], WALL, room, measure), WALL_LINES, WALL, room, measure)
    lines.forEach((line, index) => text(line, MARGIN, 64 + index * 26, 26, WALL, ink, { opacity: 0.92 }))
    stats(64 + lines.length * 26 + 24, true)
    picture(176, 'middle')
  } else {
    top(data.labels.article, undefined)
    const room = CARD_WIDTH - 2 * MARGIN
    const { lines: sentences, title, author } = data.quote ?? { lines: [], title: data.name, author: '' }
    const lines = wrapQuote(sentences, room, measure)
    lines.forEach((line, index) => text(line, MARGIN, 62 + index * 33, 33, QUOTE, ink))
    const fromTop = 62 + lines.length * 33 + 12
    const titleFont: Font = { family: 'serif', size: 12, weight: 700, isItalic: true }
    // Where the two are too long for one line, both give way, the author first.
    const share = (room - 10.5) * 0.4
    const titleWidth = measure(title, titleFont).width
    const authorRoom = Math.max(share, room - 10.5 - titleWidth)
    // The translator is named where there is room.
    const by = measure(author, LABEL).width > authorRoom ? author.replace(/, translated by .*/, '') : author
    const shownAuthor = by ? fitText(by, LABEL, authorRoom, measure) : ''
    const authorWidth = shownAuthor ? measure(shownAuthor, LABEL).width + 10.5 : 0
    row(MARGIN, fromTop, 18, [
      [titleWidth <= room - authorWidth ? title : fitWords(title, titleFont, room - authorWidth, measure), titleFont, ink, 0],
      ...(shownAuthor ? [[shownAuthor, LABEL, sub, 10.5] as [string, Font, string, number]] : []),
    ])
    stats(fromTop + 18 + 20, true)
    picture(176, 'middle')
  }
  ops.push(...layoutFoot(data.labels.slogan, colors, measure))
  return { background: colors.background, ops }
}
