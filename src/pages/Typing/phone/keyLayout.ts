/** The keys as geometry, and what a finger on them means. */
export type Alphabet = 'latin' | 'russian' | 'digits'
type Rows = {
  rows: string[]
  /** How far each row is moved to the right, in keys. */
  start: number[]
}
/** The Russian keyboard is the one of a phone, where ъ is on the key of ь, and ё on the key of е. */
const ALPHABETS: Record<Alphabet, Rows> = {
  latin: { rows: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'], start: [0, 0.5, 1.5] },
  russian: { rows: ['йцукенгшщзх', 'фывапролджэ', 'ячсмитьбю'], start: [0, 0, 1] },
  /** For dates, prices and postcodes. */
  digits: { rows: ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'], start: [0, 0, 0.5, 1.5] },
}
/** Every keyboard has as many rows of letters. */
const LETTER_ROWS = 3
/** The digits are above them. They are as far from each other as the letters of the first row. */
const toLetterRow = (row: number, rows: string[]) => Math.max(0, row - (rows.length - LETTER_ROWS))
/** As wide as the keys of a real keyboard, on a phone that is unfolded and on a tablet. Wider ones would be too far apart for the hands. */
const MAX_UNIT = 100
/** When the keyboard is split, the left thumb has this many letters of each row. */
const LEFT_LETTERS = [5, 5, 4]
/** So that a thumb reaches from the edge to the last key of its half, on a phone that is held with both hands. */
const MAX_SPLIT_UNIT = 64
/** The least room between the halves, in keys. */
const SPLIT_GAP = 1

/**
 * How far the key that is due reaches over its edges, in parts of a key: sideways, up, down. Thumbs land below the middle
 * of a key, so it reaches further down. A word from memory gets less help.
 */
const REACH = {
  copy: { side: 0.35, up: 0.15, down: 0.4 },
  recall: { side: 0.15, up: 0.08, down: 0.28 },
}
/** A finger misses by as much on large keys as on small ones, so the reach only grows up to the size of the keys of a phone. */
const USUAL = { unit: 52, rowHeight: 54 }
/** Further away from the middle of a key, a point is on none, in keys. The keys at the start and the end of a row reach a bit further. */
const MAX_DISTANCE = [1.1, 1.1, 0.8]

export type Reach = keyof typeof REACH

export type Key = { letter: string; x: number; y: number }

export type KeyboardLayout = {
  alphabet: Alphabet
  rows: string[]
  rowHeight: number
  /** The width of a key. */
  unit: number
  /** The middle of each key. */
  keys: Record<string, Key>
  /** Where this thumb usually lands, away from the middle of a key, in pixels. */
  shift: [number, number]
}

type LayoutOptions = {
  shift?: [number, number]
  /** One half for each thumb, at the sides of the screen. */
  isSplit?: boolean
  alphabet?: Alphabet
}

const SIDE = 3

export function createLayout(
  width: number,
  rowHeight: number,
  { shift = [0, 0], isSplit = false, alphabet = 'latin' }: LayoutOptions = {},
): KeyboardLayout {
  const { rows, start: rowStart } = ALPHABETS[alphabet]
  const columns = rows[0].length
  const room = width - SIDE * 2
  const unit = isSplit ? Math.min(MAX_SPLIT_UNIT, room / (columns + SPLIT_GAP)) : Math.min(MAX_UNIT, room / columns)
  const start = isSplit ? SIDE : (width - unit * columns) / 2
  const gap = isSplit ? room - unit * columns : 0
  const keys: Record<string, Key> = {}
  rows.forEach((row, r) =>
    row.split('').forEach((letter, i) => {
      const x = start + (rowStart[r] + i + 0.5) * unit + (i < LEFT_LETTERS[toLetterRow(r, rows)] ? 0 : gap)
      keys[letter] = { letter, x, y: (r + 0.5) * rowHeight }
    }),
  )
  return { alphabet, rows, rowHeight, unit, keys, shift }
}

/**
 * The key under a point. There are no gaps between the keys, except between the halves. Beside the last row, a phone has
 * Shift and Backspace, and a press there out of habit is nothing. Neither is one below the keys, where the hand holds the
 * phone.
 */
export function keyAt(layout: KeyboardLayout, x: number, y: number): string | null {
  if (y > layout.rows.length * layout.rowHeight) return null
  const left = x - layout.shift[0]
  const row = Math.max(0, Math.min(layout.rows.length - 1, Math.floor((y - layout.shift[1]) / layout.rowHeight)))
  const distance = (letter: string) => Math.abs(layout.keys[letter].x - left)
  const nearest = layout.rows[row].split('').reduce((best, letter) => (distance(letter) < distance(best) ? letter : best))
  return distance(nearest) > layout.unit * MAX_DISTANCE[toLetterRow(row, layout.rows)] ? null : nearest
}

/** Where a point is from the middle of a key, in keys and rows. */
export function offset(layout: KeyboardLayout, letter: string, x: number, y: number): [number, number] {
  const key = layout.keys[letter]
  return [(x - layout.shift[0] - key.x) / layout.unit, (y - layout.shift[1] - key.y) / layout.rowHeight]
}

export function isWithin(layout: KeyboardLayout, letter: string, x: number, y: number, reach: Reach): boolean {
  const [dx, dy] = offset(layout, letter, x, y)
  const { side, up, down } = REACH[reach]
  const [sideways, along] = [Math.min(1, USUAL.unit / layout.unit), Math.min(1, USUAL.rowHeight / layout.rowHeight)]
  return Math.abs(dx) <= 0.5 + side * sideways && dy >= -0.5 - up * along && dy <= 0.5 + down * along
}

/** Whether a finger on a key beside the one that is due is on the half that faces it. */
export function isFacing(layout: KeyboardLayout, due: string | null, x: number, y: number): boolean {
  const letter = keyAt(layout, x, y)
  if (!letter || !due || letter === due) return false
  const from = layout.keys[letter]
  const to = layout.keys[due]
  const [dx, dy] = offset(layout, letter, x, y)
  return (dx * (to.x - from.x)) / layout.unit + (dy * (to.y - from.y)) / layout.rowHeight > 0
}

function getPlace(letter: string): [number, number] | undefined {
  for (const { rows, start } of Object.values(ALPHABETS)) {
    const row = rows.findIndex((keys) => keys.includes(letter))
    if (row >= 0) return [start[row] + rows[row].indexOf(letter), row - (rows.length - LETTER_ROWS)]
  }
  return undefined
}

export function isNeighbour(a: string, b: string): boolean {
  if (a === b) return false
  const places = [getPlace(a), getPlace(b)]
  if (!places[0] || !places[1]) return false
  const [ax, ay] = places[0]
  const [bx, by] = places[1]
  return Math.abs(ay - by) <= 1 && Math.abs(ax - bx) <= (ay === by ? 1 : 0.5)
}

/** Where a finger came down, from the middle of the key that was due, in keys and rows. */
export type Touch = { dx: number; dy: number }

const MIN_TOUCHES = 40
const MAX_SHIFT = { x: 0.2, y: 0.3 }

/** Where the thumb usually lands, from the touches that were right, in keys and rows. Not from a few of them. */
export function learnShift(touches: Touch[]): [number, number] | undefined {
  if (touches.length < MIN_TOUCHES) return undefined
  const middle = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)]
  const limit = (value: number, max: number) => Math.max(-max, Math.min(max, value))
  return [limit(middle(touches.map(({ dx }) => dx)), MAX_SHIFT.x), limit(middle(touches.map(({ dy }) => dy)), MAX_SHIFT.y)]
}
