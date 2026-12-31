import type { KeyboardLayout, Reach } from './keyLayout'
import { isNeighbour, isWithin, keyAt } from './keyLayout'
import { hasCyrillic } from '@/utils/cyrillic'
import { HANGUL_KEYS, hasHangul, splitHangul } from '@/utils/hangul'
import { drawTyped, hasAccent, toPlainKeys } from '@/utils/letterKeys'

/**
 * After a mistake the hand types on until it is seen. A break this much longer than the usual time between two keys says
 * that it was seen. Never shorter than MIN_BREAK, in milliseconds.
 */
const BREAK = 1.7
const MIN_BREAK = 500
/** The last letter of a word pressed again within this time belongs to that word. */
const BOUNCE_TIME = 350
/** After a mistake: more right letters in a row than these say that the user has started over. */
const RESTART_LENGTH = 3
/** The usual time between two keys at the start, in milliseconds. */
const FIRST_PACE = 350

/**
 * A German e that belongs to the letter before, as in `fuer`, may also come this long after a word that ends in it. So may the
 * second n for the ん at the end of a Japanese word, and the vowel for its ー.
 */
const SPARE_KEY_TIME = 600

/** The key of a letter, or the first one of them. */
export const toPlain = (char: string) => toPlainKeys(char)[0] ?? char
/** The key of a phone that gives the letter. As on every Russian one, ъ is on the key of ь, and ё on the one of е. */
export const toKeyLetter = (key: string) => (key === 'ъ' ? 'ь' : key === 'ё' ? 'е' : key)
const NONE: readonly number[] = []
const isLatin = (char: string) => /^[a-z]$/i.test(char)
const isUmlaut = (char: string | undefined) => char !== undefined && /^[äöü]$/i.test(char)
/** Whether the keyboard of the phone has a key for it. */
export const isKeyLetter = (char: string) => toPlainKeys(char).length > 0

/** What goes on from one word to the next. */
export type Rhythm = {
  lastKeyAt: number | null
  /** The usual time between two keys, in milliseconds. */
  pace: number
  /** The end of the last word. */
  lastEnd: { letter: string; time: number; isUmlaut: boolean; canRepeat?: boolean; word: WordTyping } | null
}

export const createRhythm = (): Rhythm => ({ lastKeyAt: null, pace: FIRST_PACE, lastEnd: null })

export type TypeResult =
  | { kind: 'right'; from: number; isDone: boolean }
  /** The word starts over. */
  | { kind: 'wrong'; at: number; letter: string }
  /** Letters that the hand still typed after a mistake looked right, and go away again. It is not another mistake. */
  | { kind: 'back'; at: number }
  /** Another letter after a mistake that is not seen yet, or a finger that bounced. */
  | { kind: 'ignored' }
  /** Not a key. */
  | { kind: 'none' }

type TypeOptions = {
  /** The finger was on the half of its key that faces the right one. */
  isFacing?: boolean
  isAccented?: boolean
}

/**
 * One word, typed on glass. `type` answers with what happened, and the page draws it.
 *
 * As on a computer, a wrong key is a mistake and starts the word over. A finger that comes down near the right key still
 * means that key.
 */
export class WordTyping {
  /** What is typed. It changes with the spelling that the user chooses, as `tsuki` and `tuki`. */
  text: string
  /** The letter that comes next, as its index in the text. */
  at = 0
  isDone = false
  isShown: boolean
  /** The letters that a dictation hides. Without it, all of them. */
  hidden?: readonly boolean[]
  isPeeked = false
  wrongCount = 0
  /** The right keys, also the ones that were typed again. */
  rightCount = 0
  /** The hidden letters that were typed without their accent. The word is right, and they are pointed out after it. */
  noted = NONE
  /** When each letter of the text was typed. A sign that comes by itself has the time of the letter beside it. */
  times: number[] = []
  /** The wrong keys that count, for each place in the text. */
  mistakes: Record<number, string[]> = {}
  /**
   * After a mistake, until it is clear that the user has started over: how many letters in a row were right. `isSeen`: there
   * was a break since then, so the next wrong letter is another mistake.
   */
  private unseen: { right: number; isSeen: boolean } | null = null
  /** The mistakes that say that the word is not remembered. */
  forgottenCount = 0
  readonly isHangul: boolean
  readonly isRussian: boolean
  private firstPlace = 0
  /** The indexes of the letters that have a key. A letter that takes several keys is there for each of them. */
  private places: number[] = []
  /** Those letters. */
  private letters = ''
  private readonly original: { text: string; hidden?: readonly boolean[] }
  /** When the letters up to here were typed. */
  private typedAt: number[] = []
  /** The e of `ue` for ü has come, and only one belongs to it. */
  private isSpareUsed = false

  constructor(
    text: string,
    isShown: boolean,
    private readonly rhythm: Rhythm = createRhythm(),
    hidden?: readonly boolean[],
    /** After so many of these mistakes, a hidden word is shown. */
    private readonly maxForgotten = 2,
    /** For a language with several spellings of a word: the one that begins with this, or null when there is none. */
    private readonly respell?: (input: string) => string | null,
    /** Whether the digits are typed too. Otherwise they come by themselves. */
    readonly hasDigits = false,
    /** Hides the letters of another spelling. */
    private readonly hide?: (text: string) => readonly boolean[],
  ) {
    this.text = text
    this.original = { text, hidden }
    this.isShown = isShown
    // The keys of a Korean or Russian word have no Latin letters. Those come by themselves, as digits do.
    this.isHangul = hasHangul(text)
    this.isRussian = hasCyrillic(text)
    this.spell(text, hidden)
    this.at = this.firstPlace
  }

  private spell(text: string, hidden: readonly boolean[] | undefined) {
    this.text = text
    this.hidden = hidden
    const keys = text
      .split('')
      .map((char) =>
        this.hasDigits && /\d/.test(char)
          ? [char]
          : (this.isHangul || this.isRussian) && isLatin(char)
            ? []
            : toPlainKeys(char).map(toKeyLetter),
      )
    this.places = keys.flatMap((letters, index) => letters.map(() => index))
    this.letters = keys.flat().join('')
    this.firstPlace = this.places[0] ?? text.length
  }

  get due(): string | null {
    return this.letters[this.typedAt.length] ?? null
  }

  /** The letter after the one that is due. */
  get following(): string | null {
    return this.letters[this.typedAt.length + 1] ?? null
  }

  /** Whether the letter that comes next has some of its keys already. */
  get isHalf(): boolean {
    return this.typedAt.length > 0 && !this.isDone && this.places[this.typedAt.length - 1] === this.at
  }

  /** The letter of a Korean syllable that comes next. A ㄲ takes its key twice, and `isAgain` says that this is the second time. */
  get dueHangul(): { letter: string; isTwice: boolean; isAgain: boolean } | null {
    if (!this.isHangul || this.isDone) return null
    let left = this.typedAt.length - this.places.indexOf(this.at)
    for (const letter of splitHangul(this.text[this.at] ?? '')) {
      const { length } = toPlainKeys(letter)
      if (left < length) return { letter, isTwice: length > 1, isAgain: left > 0 }
      left -= length
    }
    return null
  }

  /** The letter that is due, when its key usually has another one: ё on е, and ъ on ь. */
  get dueRussian(): string | undefined {
    const letter = this.text[this.at]?.toLowerCase()
    return this.isRussian && !this.isDone && letter !== this.due ? letter : undefined
  }

  /** What a hidden letter looks like so far: the part of a Korean syllable, or the first s of ß. */
  get drawn(): string {
    if (!this.isHalf) return ''
    const first = this.places.indexOf(this.at)
    if (!this.isHangul) return this.letters.slice(first, this.typedAt.length)
    let left = this.typedAt.length - first
    const typed: string[] = []
    for (const letter of splitHangul(this.text[this.at])) {
      const keys = toPlainKeys(letter)
      // Half of a ㄲ looks like a ㄱ, so that the first press is seen.
      if (left > 0) typed.push(left < keys.length ? (HANGUL_KEYS[keys[0]] ?? letter) : letter)
      left -= keys.length
    }
    return drawTyped(typed)
  }

  /** Whether a letter or digit is typed, and does not come by itself. */
  isTypedByKey(char: string): boolean {
    return isKeyLetter(char) || (this.hasDigits && /\d/.test(char))
  }

  isLetterShown(index: number): boolean {
    return this.isShown || (this.hidden !== undefined && !this.hidden[index])
  }

  get reach(): Reach {
    return this.isLetterShown(this.at) ? 'copy' : 'recall'
  }

  /** What a point means now: the letter that is due, the first one when the word may be started over, or whatever key it is on. */
  read(layout: KeyboardLayout, x: number, y: number): { letter: string | null; key: string | null } {
    const key = keyAt(layout, x, y)
    const { due } = this
    if (!due) return { letter: key, key }
    if (isWithin(layout, due, x, y, this.reach)) return { letter: due, key }
    if (this.unseen && isWithin(layout, this.letters[0], x, y, this.reach)) return { letter: this.letters[0], key }
    return { letter: key, key }
  }

  /** Whether the word can go on with the letter, in any of its spellings. */
  canTake(letter: string): boolean {
    const { due } = this
    if (!due || letter === due) return true
    if (this.isPair(letter)) return true
    if (letter.toLowerCase() === due && this.following === due && this.places[this.typedAt.length + 1] === this.at) return true
    return this.respell !== undefined && this.respell(this.text.slice(0, this.at) + letter) !== null
  }

  /** Whether the word can be typed with these letters first. */
  canBeginWith(letters: string): boolean {
    return this.respell ? this.respell(letters) !== null : this.letters.startsWith(letters.toLowerCase())
  }

  /** Whether one key gives the whole of a letter that otherwise takes two. */
  private isPair(letter: string): boolean {
    return !/[a-z]/i.test(letter) && letter.toLowerCase() === this.text[this.at]?.toLowerCase() && toPlainKeys(letter).length > 1
  }

  /** Whether the letter still belongs to the end of the last word: the finger bounced, or it is the second n for ん. */
  isEndAgain(letter: string, now: number): boolean {
    const { lastEnd } = this.rhythm
    return lastEnd != null && letter === lastEnd.letter && now - lastEnd.time < (lastEnd.canRepeat ? SPARE_KEY_TIME : BOUNCE_TIME)
  }

  /** Whether the letter is right at this moment, so that it can count before the finger is up. */
  isRight(letter: string | null): boolean {
    return !this.isDone && letter !== null && letter === this.due
  }

  type(letter: string | null, now: number, { isFacing = false, isAccented = false }: TypeOptions = {}): TypeResult {
    if (this.isDone || !letter || (!this.hasDigits && /\d/.test(letter))) return { kind: 'none' }
    const { due, at, rhythm } = this
    // A word without any letter that has a key. One tap goes on.
    if (!due) {
      rhythm.lastKeyAt = now
      this.isDone = true
      this.at = this.text.length
      this.times = Array.from(this.text, () => now)
      return { kind: 'right', from: at, isDone: true }
    }

    // A letter typed twice on purpose is never this one.
    if (letter !== due && at === this.firstPlace && this.isEndAgain(letter, now)) return { kind: 'ignored' }
    if (letter === 'e' && due !== 'e' && this.isSpare(now)) return { kind: 'ignored' }
    const gap = rhythm.lastKeyAt === null ? Infinity : now - rhythm.lastKeyAt
    const isBreak = gap > Math.max(MIN_BREAK, rhythm.pace * BREAK)
    if (!isBreak) rhythm.pace += (gap - rhythm.pace) * 0.2
    rhythm.lastKeyAt = now

    if (this.unseen && isBreak) this.unseen = { right: 0, isSeen: true }

    if (letter === due) {
      const isNoted = !isAccented && !this.isHangul && !this.isLetterShown(at) && (hasAccent(this.text[at]) || /ъ/i.test(this.text[at]))
      const result = this.accept(now)
      if (isNoted) this.noted = [...this.noted, at]
      return result
    }
    // A German keyboard has a key for both s of ß, and a French one can give œ.
    if (this.isPair(letter)) {
      if (this.places[this.typedAt.length + 1] === at) this.goTo([...this.typedAt, now])
      return this.accept(now)
    }
    // On a keyboard with Shift, ㄲ is one key and not two.
    if (
      letter !== letter.toLowerCase() &&
      letter.toLowerCase() === due &&
      this.following === due &&
      this.places[this.typedAt.length + 1] === at
    ) {
      this.goTo([...this.typedAt, now])
      return this.accept(now)
    }
    if (this.takeOtherSpelling(letter)) return this.accept(now)
    if (this.unseen) {
      // The hand still types on, and some of it can look like the beginning of the word. Or the user has started over by now.
      // A mistake in the first letters of the new try that looks like that, such as `cac` for `cancel`, goes back without being counted.
      const count = this.countBeginning(letter)
      if (count > 0 || !this.unseen.isSeen) {
        this.unseen.right = count
        if (count > 0) this.rightCount++
        this.goTo(count > 0 ? [...this.typedAt, now].slice(-count) : [])
        return this.at === at ? { kind: 'ignored' } : { kind: 'back', at: this.at }
      }
    }

    this.wrongCount++
    const shown = (this.isHangul && HANGUL_KEYS[letter]) || letter
    const isHidden = !this.isLetterShown(at)
    // The word goes back to its own spelling, which is the same from here on.
    const place = Math.max(0, at + this.original.text.length - this.text.length)
    this.mistakes[place] = [...(this.mistakes[place] ?? []), shown]
    this.startOver()
    this.unseen = { right: 0, isSeen: false }
    // Some mistakes in hidden letters: the word is not remembered. Seeing it helps more than guessing on.
    // A finger on the near half of the key beside the right one only missed it.
    if (isHidden && !(isFacing && isNeighbour(letter, due)) && ++this.forgottenCount >= this.maxForgotten) {
      this.isShown = true
      this.isPeeked = true
    }
    return { kind: 'wrong', at: place, letter: shown }
  }

  /** Whether an e now is the second letter of `ue`, after the u has already given the ü. */
  private isSpare(now: number): boolean {
    const { lastEnd } = this.rhythm
    if (this.typedAt.length === 0) {
      if (!lastEnd?.isUmlaut || now - lastEnd.time >= SPARE_KEY_TIME) return false
      lastEnd.word.takeSpare(lastEnd.word.text.length - 1)
      this.rhythm.lastEnd = null
      return true
    }
    // In säen, the first e after the a can be either of the two.
    const last = this.places[this.typedAt.length - 1]
    if (this.isSpareUsed || !(isUmlaut(this.text[last]) || (this.text[last] === 'e' && isUmlaut(this.text[last - 1])))) return false
    this.isSpareUsed = true
    this.takeSpare(isUmlaut(this.text[last]) ? last : last - 1)
    return true
  }

  /** Whoever writes the e as well knows the umlaut. */
  private takeSpare(index: number) {
    this.noted = this.noted.filter((at) => at !== index)
  }

  /** Whether the letter belongs to another spelling of the word, such as the u of `tuki` for `tsuki`. The rest of the word follows it. */
  private takeOtherSpelling(letter: string): boolean {
    if (!this.respell) return false
    const last = this.places[this.typedAt.length - 1] ?? -1
    // A sign that has come by itself may not be there in the other spelling, as in kin'youbi and kinnyoubi.
    for (const start of [this.text.slice(0, this.at), this.text.slice(0, last + 1)]) {
      const text = this.respell(start + letter)
      if (text === null) continue
      const { hidden } = this
      const added = text.length - this.text.length
      const other = this.hide?.(text)
      this.spell(
        text,
        hidden &&
          Array.from(
            text,
            (_, i) => (i >= start.length && other ? other[i] : hidden[i < start.length ? i : Math.max(start.length, i - added)]) ?? true,
          ),
      )
      return true
    }
    return false
  }

  /** How many of the last letters are the beginning of the word, with a letter that is not the one that was due. */
  private countBeginning(letter: string): number {
    const typed = this.letters.slice(0, this.typedAt.length) + letter
    let count = typed.length - 1
    while (count > 0 && !typed.endsWith(this.letters.slice(0, count))) count--
    return count
  }

  private accept(now: number): TypeResult {
    const from = this.at
    this.goTo([...this.typedAt, now])
    this.rightCount++
    if (this.unseen && ++this.unseen.right > RESTART_LENGTH) this.unseen = null
    this.isDone = this.at >= this.text.length
    if (this.isDone)
      this.rhythm.lastEnd = {
        letter: this.letters[this.letters.length - 1],
        time: now,
        isUmlaut: isUmlaut(this.text[this.text.length - 1]),
        word: this,
        canRepeat: this.respell !== undefined && /[n-]$/.test(this.text),
      }
    return { kind: 'right', from, isDone: this.isDone }
  }

  /** As many letters are typed as there are times. */
  private goTo(typedAt: number[]) {
    this.typedAt = typedAt
    this.isSpareUsed = false
    this.at = this.places[typedAt.length] ?? this.text.length
    if (this.noted.some((index) => index >= this.at)) this.noted = this.noted.filter((index) => index < this.at)
    this.times = []
    typedAt.forEach((time, i) => {
      const end = this.places[i + 1] ?? this.text.length
      while (this.times.length < end) this.times.push(time)
    })
  }

  private startOver() {
    if (this.text !== this.original.text) this.spell(this.original.text, this.original.hidden)
    this.goTo([])
  }

  /** The word ends here, in a shorter spelling. */
  finishAs(text: string) {
    this.spell(text, this.hidden?.slice(0, text.length))
    this.goTo(this.typedAt)
    this.isDone = true
  }

  /** Another try from the first letter, for a word that was left. Its mistakes stay. */
  restart() {
    this.isDone = false
    this.unseen = null
    this.startOver()
  }

  /** The mistakes from before a refresh. */
  restoreMistakes(count: number, mistakes: Record<number, string[]>, isPeeked: boolean) {
    this.wrongCount = count
    this.mistakes = mistakes
    if (this.isShown) return
    this.forgottenCount = count
    this.isShown = count >= this.maxForgotten
    this.isPeeked = isPeeked || this.isShown
  }

  /** The time of a break is not typing time. */
  addBreak(time: number) {
    this.goTo(this.typedAt.map((typedAt) => typedAt + time))
  }

  /** The user turns the dictation on or off in the middle of the word. What is typed stays. */
  setShown(isShown: boolean) {
    this.isShown = isShown
  }

  /** The user looked at the answer. */
  peek() {
    if (!this.isShown) this.isPeeked = true
  }
}
