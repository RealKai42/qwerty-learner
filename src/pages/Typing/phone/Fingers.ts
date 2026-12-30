import type { WordTyping } from './WordTyping'
import { isFacing, isWithin } from './keyLayout'
import type { KeyboardLayout } from './keyLayout'

/** Two thumbs that come down this close together can swap their order, in milliseconds. */
const SWAP_TIME = 70

type Finger = {
  x: number
  y: number
  start: { x: number; y: number }
  since: number
}

export type Press = {
  letter: string | null
  key: string | null
  isRescued: boolean
  isFacing: boolean
  /** Where the finger came down. A key that was not touched has none. */
  start?: { x: number; y: number }
  /** From a keyboard that is connected to the phone. */
  isHardware?: boolean
  /** The key has the accent on it, as é on a French keyboard. */
  isAccented?: boolean
}

type FingerOptions = {
  getWord: () => WordTyping
  getLayout: () => KeyboardLayout
  onLetter: (press: Press, now: number) => void
  /** The key to show under a finger, or null when the finger is gone. */
  onKey: (id: number, key: string | null) => void
}

/**
 * Fingers, in the order in which they came down. The right letter counts at once. Any other waits until the finger is up or
 * the next one is down, so that it can still slide to the key that was meant.
 */
export class Fingers {
  private readonly waiting = new Map<number, Finger>()

  constructor(private readonly options: FingerOptions) {}

  down(id: number, x: number, y: number, now: number) {
    const { getWord, getLayout, onKey } = this.options
    const finger = { x, y, start: { x, y }, since: now }
    const other = this.findSwapped(x, y, now)
    if (other) {
      onKey(id, getWord().due)
      this.send(finger, now)
      this.settle(other.id, other.finger, now)
      return
    }
    this.settleAll(now)
    const { letter } = getWord().read(getLayout(), x, y)
    onKey(id, letter)
    if (getWord().isRight(letter)) this.send(finger, now)
    else this.waiting.set(id, finger)
  }

  move(id: number, x: number, y: number) {
    const finger = this.waiting.get(id)
    if (!finger) return
    finger.x = x
    finger.y = y
    this.options.onKey(id, this.options.getWord().read(this.options.getLayout(), x, y).letter)
  }

  up(id: number, now: number) {
    const finger = this.waiting.get(id)
    if (finger) this.settle(id, finger, now)
    this.options.onKey(id, null)
  }

  /** The system took the touch. Nothing was typed. */
  cancel(id: number) {
    this.waiting.delete(id)
    this.options.onKey(id, null)
  }

  /** Forgets the fingers of a word that is no longer on show. */
  clear() {
    this.waiting.clear()
  }

  get count() {
    return this.waiting.size
  }

  /** In a shown word: two thumbs came down as good as together, and the letters are right the other way round. */
  private findSwapped(x: number, y: number, now: number): { id: number; finger: Finger } | null {
    const word = this.options.getWord()
    const [first, ...others] = Array.from(this.waiting)
    if (!word.isShown || word.isDone || !word.due || !first || others.length > 0) return null
    const [id, finger] = first
    if (now - finger.since > SWAP_TIME) return null
    const layout = this.options.getLayout()
    const following = word.following
    const isSwapped = !!following && isWithin(layout, word.due, x, y, 'copy') && isWithin(layout, following, finger.x, finger.y, 'copy')
    return isSwapped ? { id, finger } : null
  }

  private settleAll(now: number) {
    for (const [id, finger] of Array.from(this.waiting)) this.settle(id, finger, now)
  }

  private settle(id: number, finger: Finger, now: number) {
    this.waiting.delete(id)
    this.send(finger, now)
  }

  private send({ x, y, start }: Finger, now: number) {
    const { getWord, getLayout, onLetter } = this.options
    const word = getWord()
    const { letter, key } = word.read(getLayout(), x, y)
    onLetter({ letter, key, isRescued: letter !== key, isFacing: isFacing(getLayout(), word.due, x, y), start }, now)
  }
}
