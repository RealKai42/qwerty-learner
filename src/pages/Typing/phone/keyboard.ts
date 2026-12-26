/** The keys as geometry, and what a finger on them means. */
export const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']
/** How far each row is moved to the right, in keys. */
const ROW_START = [0, 0.5, 1.5]

/**
 * How far the key that is due reaches over its edges, in parts of a key: sideways, up, down. Thumbs land below the middle
 * of a key, so it reaches further down. A word from memory gets less help.
 */
const REACH = {
  copy: { side: 0.35, up: 0.15, down: 0.4 },
  recall: { side: 0.15, up: 0.08, down: 0.28 },
}

export type Reach = keyof typeof REACH

export type Key = { letter: string; x: number; y: number }

export type KeyboardLayout = {
  rowHeight: number
  /** The width of a key. */
  unit: number
  /** The middle of each key. */
  keys: Record<string, Key>
  /** Where this thumb usually lands, away from the middle of a key, in pixels. */
  shift: [number, number]
}

export function createLayout(width: number, rowHeight: number, shift: [number, number] = [0, 0], side = 3): KeyboardLayout {
  const unit = (width - side * 2) / 10
  const keys: Record<string, Key> = {}
  ROWS.forEach((row, r) =>
    row.split('').forEach((letter, i) => {
      keys[letter] = { letter, x: side + (ROW_START[r] + i + 0.5) * unit, y: (r + 0.5) * rowHeight }
    }),
  )
  return { rowHeight, unit, keys, shift }
}

/**
 * The key under a point. There are no gaps between the keys. Beside the last row, a phone has Shift and Backspace, and a
 * press there out of habit is nothing. Neither is one below the keys, where the hand holds the phone.
 */
export function keyAt(layout: KeyboardLayout, x: number, y: number): string | null {
  if (y > ROWS.length * layout.rowHeight) return null
  const left = x - layout.shift[0]
  const row = Math.max(0, Math.min(2, Math.floor((y - layout.shift[1]) / layout.rowHeight)))
  const distance = (letter: string) => Math.abs(layout.keys[letter].x - left)
  const nearest = ROWS[row].split('').reduce((best, letter) => (distance(letter) < distance(best) ? letter : best))
  return row === 2 && distance(nearest) > layout.unit * 0.8 ? null : nearest
}

/** Where a point is from the middle of a key, in keys and rows. */
export function offset(layout: KeyboardLayout, letter: string, x: number, y: number): [number, number] {
  const key = layout.keys[letter]
  return [(x - layout.shift[0] - key.x) / layout.unit, (y - layout.shift[1] - key.y) / layout.rowHeight]
}

export function isWithin(layout: KeyboardLayout, letter: string, x: number, y: number, reach: Reach): boolean {
  const [dx, dy] = offset(layout, letter, x, y)
  const { side, up, down } = REACH[reach]
  return Math.abs(dx) <= 0.5 + side && dy >= -0.5 - up && dy <= 0.5 + down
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

function getPlace(letter: string): [number, number] {
  const row = ROWS.findIndex((keys) => keys.includes(letter))
  return [ROW_START[row] + ROWS[row].indexOf(letter), row]
}

export function isNeighbour(a: string, b: string): boolean {
  if (a === b) return false
  const [ax, ay] = getPlace(a)
  const [bx, by] = getPlace(b)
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
  return [
    limit(middle(touches.map(({ dx }) => dx)), MAX_SHIFT.x),
    limit(middle(touches.map(({ dy }) => dy)), MAX_SHIFT.y),
  ]
}
