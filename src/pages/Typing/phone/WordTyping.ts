import type { KeyboardLayout, Reach } from './keyboard'
import { isNeighbour, isWithin, keyAt } from './keyboard'

/**
 * After a mistake the user types on until it is seen. A break this much longer than the usual time between two keys says
 * that it was seen. Never shorter than MIN_BREAK, in milliseconds.
 */
const BREAK = 1.7
const MIN_BREAK = 500
/** The last letter of a word pressed again within this time belongs to that word. */
const BOUNCE_TIME = 350
/** The usual time between two keys at the start, in milliseconds. */
const FIRST_PACE = 350

const toPlain = (char: string) => (char.normalize('NFD')[0] ?? '').toLowerCase()
/** Whether the keyboard of the phone has a key for it. */
export const isKeyLetter = (char: string) => /^[a-z]$/.test(toPlain(char))

/** What goes on from one word to the next. */
export type Rhythm = {
  lastKeyAt: number | null
  /** The usual time between two keys, in milliseconds. */
  pace: number
  /**
   * The end of the last word. `rest`: the letters that may still come, because the last one was also the beginning of the
   * word, and the user may have started it over.
   */
  lastEnd: { letter: string; time: number; rest: string } | null
}

export const createRhythm = (): Rhythm => ({ lastKeyAt: null, pace: FIRST_PACE, lastEnd: null })

export type TypeResult =
  /** Right. `carried`: the letter before it was a slip, and is now taken as it was meant. */
  | { kind: 'right' | 'carried'; from: number; isDone: boolean }
  /** A finger on the key beside the right one. It does not count. */
  | { kind: 'slip'; at: number; letter: string }
  | { kind: 'wrong'; at: number; letter: string; isCounted: boolean; startsOver: boolean; reveals: boolean }
  /** The letters go back to an earlier place, and that has to be seen. It is not a mistake. */
  | { kind: 'back'; at: number }
  /** Another letter after a mistake that is not seen yet, or a finger that bounced. */
  | { kind: 'ignored' }
  /** Not a key. */
  | { kind: 'none' }

type TypeOptions = {
  /** The finger was on the half of its key that faces the right one. */
  isFacing?: boolean
}

/**
 * One word, typed on glass. `type` answers with what happened, and the page draws it.
 *
 * A slip is a finger on the key beside the right one. A shown word takes every neighbour for a slip. From memory, only the
 * half of the neighbour that faces the right key is one, because the other half can be a real mistake. A slip costs one more
 * press at most, and none when the user types on: the next letter shows what it was meant to be.
 *
 * After a mistake in a shown word, the user can type on or start the word over, as on a computer. From memory, the word
 * starts over by itself, but not after a neighbour, which can still be a slip. There, both are right as well.
 */
export class WordTyping {
  readonly text: string
  /** The letter that comes next, as its index in the text. */
  at = 0
  isDone = false
  isShown: boolean
  isPeeked = false
  wrongCount = 0
  slipCount = 0
  /** The right keys, also the ones that were typed again. */
  rightCount = 0
  /** When each letter of the text was typed. A sign that comes by itself has the time of the letter beside it. */
  times: number[] = []
  /** The wrong keys that count, for each place in the text. */
  mistakes: Record<number, string[]> = {}
  /** The first wrong key at this place, until the right one. */
  private trouble: { letter: string; isSlip: boolean; isCounted: boolean; isTriedAgain: boolean; time: number } | null = null
  /** After a mistake that the user has not seen yet: how many right letters in a row there are, and how many say that it was seen. */
  private unseen: { right: number; need: number; isFromStart: boolean } | null = null
  /** The next letter may stand for the one that is due as well. */
  private isMaybeAhead = false
  /** After a mistake that leaves the word where it is: the letters since then. `isDue`: it was the right one. */
  private again: { letter: string; isDue: boolean; isBreak: boolean; time: number }[] | null = null
  /** The word was started over a moment ago. The user may have meant to type on from here instead. */
  private resume: { at: number; times: number[] } | null = null
  private readonly firstPlace: number
  /** The indexes of the letters that have a key. */
  private readonly places: number[]
  /** Those letters. */
  private readonly letters: string

  constructor(text: string, isShown: boolean, private readonly rhythm: Rhythm = createRhythm()) {
    this.text = text
    this.isShown = isShown
    this.places = text.split('').flatMap((char, index) => (isKeyLetter(char) ? [index] : []))
    this.letters = this.places.map((index) => toPlain(text[index])).join('')
    this.firstPlace = this.places[0] ?? text.length
    this.at = this.firstPlace
  }

  /** After a mistake, until the right letter comes. Other letters go nowhere, and the page has to show that. */
  get isStuck(): boolean {
    return this.trouble !== null
  }

  get due(): string | null {
    return this.at < this.text.length ? toPlain(this.text[this.at]) : null
  }

  /** The letter after the one that is due. */
  get following(): string | null {
    return this.letterAfter(this.at, 1)
  }

  get reach(): Reach {
    return this.isShown ? 'copy' : 'recall'
  }

  /** The letter that comes `count` letters after the place. */
  private letterAfter(at: number, count: number): string | null {
    const place = this.places[this.places.indexOf(at) + count]
    return place === undefined ? null : toPlain(this.text[place])
  }

  /** Whether the next letter may stand for the one that is due as well. */
  private get canCarryOn(): boolean {
    if (this.isMaybeAhead) return true
    return this.trouble !== null && this.trouble.isSlip && !this.trouble.isTriedAgain && this.letterAfter(this.at, 1) !== this.due
  }

  /** What a point means now: the letter that is due, the one after a slip, or whatever key it is on. */
  read(layout: KeyboardLayout, x: number, y: number): { letter: string | null; key: string | null } {
    const key = keyAt(layout, x, y)
    const { due } = this
    if (!due) return { letter: key, key }
    if (isWithin(layout, due, x, y, this.reach)) return { letter: due, key }
    const following = this.canCarryOn ? this.letterAfter(this.at, 1) : null
    if (following && isWithin(layout, following, x, y, this.reach)) return { letter: following, key }
    return { letter: key, key }
  }

  /** Whether the letter is right at this moment, so that it can count before the finger is up. */
  isRight(letter: string | null): boolean {
    if (this.isDone || !this.due || !letter) return false
    return letter === this.due || (this.canCarryOn && letter === this.letterAfter(this.at, 1))
  }

  type(letter: string | null, now: number, { isFacing = false }: TypeOptions = {}): TypeResult {
    if (this.isDone || !letter) return { kind: 'none' }
    // A word without any letter that has a key. One tap goes on.
    if (!this.due) {
      this.rhythm.lastKeyAt = now
      return this.accept(0)
    }

    const { due, at, rhythm } = this
    if (this.isRestOfLastWord(letter, now)) return { kind: 'ignored' }
    const { lastEnd } = rhythm
    // The finger bounced. A letter typed twice on purpose is never this one.
    if (lastEnd && letter === lastEnd.letter && letter !== due && at === this.firstPlace && now - lastEnd.time < BOUNCE_TIME) {
      return { kind: 'ignored' }
    }
    const gap = rhythm.lastKeyAt === null ? Infinity : now - rhythm.lastKeyAt
    const isBreak = gap > Math.max(MIN_BREAK, rhythm.pace * BREAK)
    if (!isBreak) rhythm.pace += (gap - rhythm.pace) * 0.2
    rhythm.lastKeyAt = now

    const { unseen, resume } = this
    this.resume = null
    if (isBreak) this.unseen = null

    // The word started over, but the user goes on where the mistake was.
    if (resume && letter !== due && letter === toPlain(this.text[resume.at])) {
      this.at = resume.at
      this.times = resume.times
      return this.accept(1)
    }

    const startedOver = this.noteAgain(letter, now, isBreak)
    if (startedOver) return startedOver

    // The word started over, but the rest of it still came, and a letter of that looked right by chance. It goes away again.
    if (unseen?.isFromStart && letter !== due && !this.trouble && !this.canCarryOn && at > this.firstPlace) {
      const first = toPlain(this.text[this.firstPlace])
      if (!isBreak || letter === first) {
        this.at = this.firstPlace
        this.times = []
        if (letter === first) {
          this.accept(1)
          return { kind: 'back', at: this.at }
        }
        unseen.right = 0
        return { kind: 'back', at: this.at }
      }
    }
    if (this.unseen && !this.isShown && letter !== due && !this.trouble && !this.canCarryOn) {
      this.unseen.right = 0
      // One letter was right by chance, and the others go nowhere. The user has not seen it yet, and may still start over.
      this.again ??= []
      return { kind: 'ignored' }
    }

    if (letter === due) {
      // Pressed again, or already the second of two equal letters? The next letter tells.
      const isMaybeAhead = !!this.trouble?.isSlip && this.letterAfter(at, 1) === due
      const result = this.accept(1)
      this.isMaybeAhead = isMaybeAhead
      return result
    }
    if (this.canCarryOn && letter === this.letterAfter(at, 1)) return this.accept(2)
    this.isMaybeAhead = false

    const isBeside = isNeighbour(letter, due)
    const isSlip = isBeside && (this.isShown || isFacing)
    if (this.trouble) {
      // Typing on without looking is one mistake, however long it goes on. Only a break makes the next key a second try.
      const { trouble } = this
      if (!isBreak) return { kind: 'ignored' }
      trouble.isTriedAgain = true
      if (trouble.isSlip && isSlip && letter !== trouble.letter) return { kind: 'slip', at, letter }
      const isCounted = !trouble.isCounted
      if (isCounted) this.count(letter)
      trouble.isCounted = true
      return this.toWrong(letter, isCounted, !this.isShown)
    }

    const isNew = this.unseen === null
    this.trouble = { letter, isSlip, isCounted: !isNew || !isSlip, isTriedAgain: false, time: now }
    this.unseen ??= { right: 0, need: 2, isFromStart: false }
    if (this.isShown || isBeside) this.again = []
    if (isSlip) {
      this.slipCount++
      return { kind: 'slip', at, letter }
    }
    if (isNew) this.count(letter)
    // From memory, a neighbour can still be a slip. It counts, but it does not cost the word.
    return this.toWrong(letter, isNew, !this.isShown && !isBeside)
  }

  /** A word like `test`, started over at its last letter, is done at once. The hand still types the rest. */
  private isRestOfLastWord(letter: string, now: number): boolean {
    const { lastEnd } = this.rhythm
    if (!lastEnd?.rest) return false
    const isRest = this.at === this.firstPlace && letter !== this.due && letter === lastEnd.rest[0] && now - lastEnd.time < MIN_BREAK
    lastEnd.rest = isRest ? lastEnd.rest.slice(1) : ''
    lastEnd.time = now
    return isRest
  }

  /** How many of the last letters are the beginning of the word. */
  private countAgain(): number {
    const typed = this.again?.map(({ letter }) => letter).join('') ?? ''
    for (let count = Math.min(typed.length, this.letters.length); count > 0; count--) {
      if (typed.endsWith(this.letters.slice(0, count))) return count
    }
    return 0
  }

  /**
   * People who learned on a computer start the word over after a mistake. The first letter after a break shows that, or the
   * first two letters. From memory, there has to be a break. When that letter was only another slip, `resume` leads back.
   */
  private noteAgain(letter: string, now: number, isBreak: boolean): TypeResult | null {
    const { again, at, due } = this
    if (!again) return null
    again.push({ letter, isDue: letter === due, isBreak, time: now })
    const count = this.countAgain()
    if (count === 0) {
      // The right letter, and not one of the beginning: the user has gone on.
      if (letter === due) this.again = null
      return null
    }
    // As long as every letter was due, the user may as well have gone on.
    const beginning = again.slice(-count)
    if (beginning.every(({ isDue }) => isDue)) return null
    if (count === 1 && !isBreak) return null
    // A misspelling typed on without looking can have the first two letters in it by chance: `envirom-en-t`.
    if (!this.isShown && !beginning[0].isBreak) return null

    const isAtMistake = this.trouble !== null
    again.forEach((entry) => (entry.isDue = true))
    this.trouble = null
    this.unseen = null
    this.isMaybeAhead = false
    this.resume = isAtMistake && count === 1 ? { at, times: this.times } : null
    this.times = []
    beginning.forEach(({ time }, i) => this.fillTimes(this.places[i + 1] ?? this.text.length, time))
    this.rightCount++
    this.at = this.places[count] ?? this.text.length
    if (this.at >= this.text.length) return this.accept(0)
    return { kind: 'back', at: this.at }
  }

  private count(letter: string) {
    this.wrongCount++
    this.mistakes[this.at] = [...(this.mistakes[this.at] ?? []), letter]
  }

  private fillTimes(end: number, time: number) {
    while (this.times.length < end) this.times.push(time)
  }

  /** The time of a break is not typing time. */
  addBreak(time: number) {
    this.times = this.times.map((typedAt) => typedAt + time)
    if (this.trouble) this.trouble.time += time
    if (this.resume) this.resume.times = this.resume.times.map((typedAt) => typedAt + time)
    this.again?.forEach((entry) => (entry.time += time))
  }

  private toWrong(letter: string, isCounted: boolean, startsOver: boolean): TypeResult {
    const { at } = this
    if (!startsOver) return { kind: 'wrong', at, letter, isCounted, startsOver, reveals: false }
    this.trouble = null
    this.again = null
    this.at = this.firstPlace
    this.times = []
    this.unseen = { right: 0, need: 3, isFromStart: true }
    // Two mistakes: the word is not remembered. Seeing it helps more than guessing on.
    const reveals = !this.isShown && this.wrongCount >= 2
    if (reveals) {
      this.isShown = true
      this.isPeeked = true
    }
    return { kind: 'wrong', at, letter, isCounted, startsOver, reveals }
  }

  private accept(count: number): TypeResult {
    const from = this.at
    const now = this.rhythm.lastKeyAt ?? 0
    // The letter that was slipped on was typed then.
    if (count > 1) this.fillTimes(this.places[this.places.indexOf(from) + 1] ?? this.text.length, this.trouble?.time ?? now)
    this.trouble = null
    this.rightCount += count
    this.isMaybeAhead = false
    const index = this.places.indexOf(from) + count
    this.at = count === 0 ? this.text.length : this.places[index] ?? this.text.length
    if (this.unseen && (count > 1 || ++this.unseen.right >= this.unseen.need)) this.unseen = null
    this.fillTimes(this.at, now)
    this.isDone = this.at >= this.text.length
    if (this.isDone && this.places.length > 0) {
      const { letters, rhythm } = this
      const again = this.countAgain()
      rhythm.lastEnd = { letter: letters[letters.length - 1], time: rhythm.lastKeyAt ?? 0, rest: again > 0 ? letters.slice(again) : '' }
    }
    return { kind: count > 1 ? 'carried' : 'right', from, isDone: this.isDone }
  }

  /** The user turns the dictation on or off in the middle of the word. What is typed stays. */
  setShown(isShown: boolean) {
    this.isShown = isShown
    this.again = null
    this.resume = null
  }

  /** The user looked at the answer. */
  peek() {
    if (!this.isShown) this.isPeeked = true
  }
}
