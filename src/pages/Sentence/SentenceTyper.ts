import type { ErrorHandleType } from '@/typings'
import { isCyrillic } from '@/utils/cyrillic'
import type { LetterMistakes } from '@/utils/db/record'
import type { SentenceMistake, SentenceMode, WordKeys } from '@/utils/db/sentences'
import { isHangul, keyOfHangul } from '@/utils/hangul'
import { NO_OPEN_KEYS, readLetterKey, readRest, readRestKey, splitLetter } from '@/utils/letterKeys'
import type { OpenKeys } from '@/utils/letterKeys'
import { straightenQuotes, withoutAccent } from '@/utils/text'

export type TyperSettings = {
  /** 'clear' starts the word over after a mistake. 'continue' marks the letter, and the user goes on or corrects it. */
  onMistake: ErrorHandleType
  /** Whether capital letters and punctuation have to be typed too. */
  isStrict: boolean
}

/** A word to hide: in lower case, wherever it is in the sentence, or by its place, from 0. */
export type Blank = string | number

export type TyperLine = {
  text: string
  blanks: Blank[]
  hides: 'nothing' | 'blanks' | 'all'
}

/** What each way to type hides. */
export const HIDDEN: Record<SentenceMode, TyperLine['hides']> = {
  copy: 'nothing',
  cloze: 'blanks',
  translation: 'all',
  dictation: 'all',
}

/** A letter that was typed: right, left out, or another character in its place. */
type Mark = 'right' | 'missed' | { typed: string }

export type TyperWord = {
  text: string
  characters: string[]
  /** The part between the punctuation around the word. */
  start: number
  end: number
  line: number
  /** How many characters are typed. */
  position: number
  marks: (Mark | undefined)[]
  /** What the keys so far leave open of a letter that takes more than one, such as ß and 한. */
  open: OpenKeys
  /** The keys that still belong to a letter that was wrong. */
  keysToPass: number
  mistakeCount: number
  /** The keys that were wrong, by the place of the right character. */
  wrongKeys: LetterMistakes
  /** The characters that are typed, in their order, each with the time since the key before it, or the time of all its keys. */
  typed: { position: number; gap: number }[]
  isPeeked: boolean
  isFinished: boolean
  isBlank: boolean
  /** Time spent on the word, in milliseconds. */
  time: number
  /** Changes whenever the word has to be drawn again. */
  version: number
  /** Changes with every key that does not fit after the word. */
  bumpCount: number
}

export type LineResult = {
  correctCount: number
  wrongCount: number
  time: number
  mistakes: SentenceMistake[]
  /** The time for each letter of each word, to find those that took long. */
  words: { word: string; time: number }[]
  /** What the statistics need about the keys. */
  keys: WordKeys[]
  /** Typed on the screen of a phone. */
  isPhone?: true
}

/** The mistakes in a sentence that is not finished, kept over a refresh. */
export type LineDraft = {
  wrongCount: number
  words: { index: number; mistakeCount: number; isPeeked: boolean; wrongKeys?: LetterMistakes }[]
}

/** What the voice has to know of a word. */
export type SpokenWord = { text: string; line: number }

/** What the pages need of the typer, whether the keys are those of a computer or of a phone. */
export interface LineTyper {
  readonly line: number
  /** The word that is typed. */
  readonly word: SpokenWord
  readonly hasBegunWord: boolean
  readonly isLineTyped: boolean
  readonly progress: { line: number; correctCount: number; wrongCount: number; time: number } | undefined
  readonly lineShare: number
  readonly subscribe: (listener: () => void) => () => void
  isCovered(word: SpokenWord): boolean
  addBlanks(line: number, blanks: Blank[]): void
  restoreDraft(line: number, draft: LineDraft): void
  goToLine(line: number): void
  goOn(): void
  destroy(): void
}

export type TyperEvents = {
  onKey?: (isRight: boolean) => void
  onEnterLine?: (line: number) => void
  /** The space leads to the next word of the same sentence. */
  onEnterWord?: (word: SpokenWord) => void
  /** The first letter of a word is typed. */
  onStartWord?: (word: SpokenWord) => void
  /** The last letter of a word is typed. */
  onWordTyped?: (word: SpokenWord) => void
  /** The last letter is typed. The sentence stays until the space after it. */
  onLineTyped?: (line: number, result: LineResult) => void
  onMistake?: (line: number, draft: LineDraft) => void
  /** The last sentence is typed, and so is the space after it. */
  onFinish?: () => void
}

/** After a mistake the word stays for a moment, so that the user sees the wrong letter. In milliseconds. */
const CLEAR_DELAY = 280
/** For this long after a mistake, letters can still belong to the word that the fingers were typing. */
const MAX_LEFTOVER_TIME = 900
/** A longer pause is a pause, and does not count as typing. */
export const MAX_KEY_GAP = 2000
export const MAX_WORD_GAP = 6000
/** After so many mistakes, a hidden word shows its first letter, and then all of it. */
export const MISTAKES_TO_HINT = 2
export const MISTAKES_TO_SHOW = 3

const UNTYPED = { position: 0, open: NO_OPEN_KEYS, keysToPass: 0 }

/** Whether a character has to be typed. Punctuation can be left out. */
export const isLetter = (character: string) =>
  /[a-z0-9ßœæ\u0400-\u04ff\u3131-\u3163\uac00-\ud7a3]/i.test(isHangul(character) ? character : withoutAccent(character))
/** English keyboards have no key for these. */
const UPSIDE_DOWN: Record<string, string> = { '¿': '?', '¡': '!' }
/** Nor for é. */
const toKey = (character: string) =>
  isHangul(character) ? character : (UPSIDE_DOWN[character] ?? straightenQuotes(withoutAccent(character)))
/** All of its keys, in small letters. */
const toKeys = (characters: string[]) => characters.flatMap(splitLetter).map((letter) => toKey(letter).toLowerCase())

/** The part of a word between the punctuation around it. Punctuation on its own, such as a dash, is all of its part. */
export function findCore(characters: string[]): { start: number; end: number } {
  const first = characters.findIndex(isLetter)
  let end = characters.length
  while (first >= 0 && !isLetter(characters[end - 1])) end--
  return { start: Math.max(first, 0), end }
}

export const isInBlanks = (blanks: Blank[], core: string[], index: number) =>
  blanks.includes(index) || blanks.includes(core.join('').toLowerCase())

/** A draft comes from the storage, where anything can be. */
export const isLetterMistakes = (value: unknown): value is LetterMistakes =>
  typeof value === 'object' &&
  value !== null &&
  Object.values(value).every((keys) => Array.isArray(keys) && keys.every((key) => typeof key === 'string'))

/** The keys of a typed word, by the characters that were typed and not by those of the text. */
function toWordKeys({ characters, typed, wrongKeys }: TyperWord, isHidden: boolean): WordKeys {
  const mistakes: LetterMistakes = {}
  typed.forEach(({ position }, index) => {
    if (wrongKeys[position]?.length) mistakes[index] = wrongKeys[position]
  })
  return {
    word: typed.map(({ position }) => toKey(characters[position])).join(''),
    timing: typed.slice(1).map(({ gap }) => Math.round(Math.min(gap, MAX_WORD_GAP))),
    ...(Object.keys(mistakes).length > 0 && { mistakes }),
    ...(isHidden && { isHidden: true as const }),
  }
}

const hasBegun = ({ position, open }: TyperWord) => position > 0 || open.typed.length > 0

/** What happens with each key, without a page around it. The words tell when they change. */
export class SentenceTyper implements LineTyper {
  readonly words: TyperWord[]
  current = 0
  isDone = false
  isPeeking = false

  private readonly lines: { correctCount: number; wrongCount: number; time: number; isTyped: boolean }[]
  private readonly listeners = new Set<() => void>()
  private lastKeyTime = 0
  private lastGap = 0
  /** The time that the first keys of a letter of several keys took. */
  private partTime = 0
  /** The usual time between two keys. */
  private rhythm = 150
  private leftover: { until: number; max: number; rest: string[] } | undefined
  private clearTimer = 0

  constructor(
    lines: TyperLine[],
    private readonly getSettings: () => TyperSettings,
    private readonly events: TyperEvents,
  ) {
    this.lines = lines.map(() => ({ correctCount: 0, wrongCount: 0, time: 0, isTyped: false }))
    this.hides = lines.map(({ hides }) => hides)
    this.words = lines.flatMap(({ text, blanks }, line) =>
      text
        .split(/\s+/)
        .filter(Boolean)
        .map((part, index): TyperWord => {
          const characters = Array.from(part)
          const { start, end } = findCore(characters)
          return {
            text: part,
            characters,
            start,
            end,
            line,
            position: 0,
            marks: [],
            open: NO_OPEN_KEYS,
            keysToPass: 0,
            mistakeCount: 0,
            wrongKeys: {},
            typed: [],
            isPeeked: false,
            isFinished: false,
            isBlank: isInBlanks(blanks, characters.slice(start, end), index),
            time: 0,
            version: 0,
            bumpCount: 0,
          }
        }),
    )
  }

  private readonly hides: TyperLine['hides'][]

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /** Call when the page goes away. */
  destroy() {
    window.clearTimeout(this.clearTimer)
    this.listeners.clear()
  }

  get word(): TyperWord {
    return this.words[this.current]
  }

  get line(): number {
    return this.word.line
  }

  get hasBegunWord(): boolean {
    return hasBegun(this.word)
  }

  /** Whether the current sentence only waits for the space after it. */
  get isLineTyped(): boolean {
    return this.lines[this.line].isTyped
  }

  /** The keys and the time of the current sentence so far, while it is being typed. Its result comes with the last letter. */
  get progress(): { line: number; correctCount: number; wrongCount: number; time: number } | undefined {
    const { correctCount, wrongCount, time, isTyped } = this.lines[this.line]
    if (isTyped || correctCount + wrongCount === 0) return undefined
    return { line: this.line, correctCount, wrongCount, time: Math.round(time) }
  }

  /** How much of the current sentence is typed, from 0 to 1. */
  get lineShare(): number {
    const { line } = this
    let typed = 0
    let total = 0
    let first = this.current
    while (this.words[first - 1]?.line === line) first--
    for (let index = first; this.words[index]?.line === line; index++) {
      const { characters, position, isFinished } = this.words[index]
      total += characters.length
      typed += isFinished ? characters.length : position
    }
    return this.isLineTyped ? 1 : typed / total
  }

  /** The letters of a word without the punctuation around it. */
  static coreOf({ characters, start, end }: TyperWord): string {
    return characters.slice(start, end).join('')
  }

  isHidden(word: TyperWord): boolean {
    return !word.isFinished && this.isCovered(word)
  }

  /** Whether the way to type hides the word, typed or not. */
  isCovered(word: TyperWord): boolean {
    const hides = this.hides[word.line]
    return hides === 'all' || (hides === 'blanks' && word.isBlank)
  }

  /** How many letters of a hidden word are in view: after some mistakes, or while the user peeks. */
  getShownLength(word: TyperWord): number {
    if (word !== this.word || this.isDone) return 0
    if (this.isPeeking || word.mistakeCount >= MISTAKES_TO_SHOW) return word.characters.length
    return word.mistakeCount >= MISTAKES_TO_HINT ? 1 : 0
  }

  /** The key for the keyboard under the sentence, a capital with Shift. Nothing when it would give a hidden letter away. */
  get nextKey(): string | undefined {
    const { word } = this
    if (this.isDone || this.isClearing(word)) return undefined
    const { characters, open, keysToPass } = word
    // The rest of a wrong syllable belongs to the place before.
    const from = keysToPass > 0 ? word.position - 1 : word.position
    if (keysToPass === 0 && this.isComplete(word)) return ' '
    const place = characters.findIndex((other, index) => index >= from && isLetter(other))
    if (place < 0 || (this.isHidden(word) && place - word.start >= this.getShownLength(word))) return undefined
    const letters = splitLetter(characters[place])
    const next = letters[keysToPass > 0 ? letters.length - keysToPass : open.typed.length]
    // The keyboard shows a ё on the key of е.
    return keyOfHangul(next) ?? (isCyrillic(next) ? next : toKey(next)).toLowerCase()
  }

  /** Hides more words in the sentences after the current one. */
  addBlanks(line: number, blanks: Blank[]) {
    this.words
      .filter((word) => word.line === line)
      .forEach((word, index) => {
        if (!isInBlanks(blanks, word.characters.slice(word.start, word.end), index)) return
        word.isBlank = true
        word.version++
      })
    this.notify()
  }

  restoreDraft(line: number, draft: LineDraft) {
    const words = this.words.filter((word) => word.line === line)
    this.lines[line].wrongCount = draft.wrongCount
    draft.words.forEach(({ index, mistakeCount, isPeeked, wrongKeys }) => {
      const word = words[index]
      if (!word) return
      Object.assign(word, { mistakeCount, isPeeked, version: word.version + 1 })
      if (isLetterMistakes(wrongKeys)) word.wrongKeys = wrongKeys
    })
    this.notify()
  }

  /** Types one character. */
  type(character: string) {
    if (this.isDone) return
    const now = performance.now()
    const gap = now - this.lastKeyTime
    this.lastKeyTime = now
    this.lastGap = gap
    if (gap < 600) this.rhythm = this.rhythm * 0.8 + gap * 0.2
    if (this.isLeftover(character, gap, now)) return

    const word = this.word
    const line = this.lines[word.line]
    const { isStrict } = this.getSettings()
    const isFirstOfLine = !hasBegun(word) && this.words[this.current - 1]?.line !== word.line
    if (!isFirstOfLine) {
      if (!line.isTyped) line.time += Math.min(gap, MAX_KEY_GAP)
      word.time += Math.min(gap, MAX_WORD_GAP)
    }

    if (this.takePart(word, character)) return

    // One space too many is not a mistake.
    if (character === ' ' && !hasBegun(word) && !this.isComplete(word)) return

    if (this.isComplete(word)) {
      if (character === ' ') this.finishWord()
      else if (word.position < word.characters.length && character === toKey(word.characters[word.position]))
        this.accept(word, word.position)
      else if (isStrict || isLetter(character)) this.bump(word)
      return
    }

    const position = this.findMatch(word, character)
    if (position >= 0) {
      const { open } = readLetterKey(word.characters[position], character, word.open, !isStrict)
      this.accept(word, position)
      word.open = open
    } else if (isStrict || character === ' ' || isLetter(character)) this.miss(word, character, now)
  }

  /** `isWholeWord` is for Backspace together with Ctrl, Option or Command. */
  deleteBackward(isWholeWord: boolean) {
    if (this.isDone || (this.leftover && performance.now() < this.leftover.until)) return
    this.leftover = undefined
    this.clearWord()

    let word = this.word
    const { typed } = word.open
    Object.assign(word, { open: NO_OPEN_KEYS, keysToPass: 0 })
    if (typed.length <= 1 || isWholeWord) this.partTime = 0
    // A syllable goes letter by letter while it is not complete.
    if (typed.length > 0 && !isWholeWord) {
      word.open = { typed: typed.slice(0, -1), spare: '' }
      word.version++
      this.notify()
      return
    }
    if (word.position > 0) word.position--
    else {
      // A word with a mistake can still be corrected after the space.
      const previous = this.words[this.current - 1]
      const canGoBack = this.getSettings().onMistake === 'continue' && previous?.line === word.line
      if (!canGoBack || previous.marks.every((mark) => mark === 'right')) return
      word.version++
      this.current--
      word = previous
      word.isFinished = false
      while (word.position > 0 && word.marks[word.position - 1] === 'missed') word.position--
    }
    if (isWholeWord) word.position = 0
    word.marks.length = word.position
    word.typed = word.typed.filter(({ position }) => position < word.position)
    word.version++
    this.notify()
  }

  setPeeking(isPeeking: boolean) {
    if (this.isDone || this.isPeeking === isPeeking) return
    this.isPeeking = isPeeking
    if (isPeeking && this.isHidden(this.word)) {
      this.word.isPeeked = true
      this.reportDraft()
    }
    this.word.version++
    this.notify()
  }

  /** Goes to the start of a sentence. */
  goToLine(line: number) {
    const start = this.words.findIndex((word) => word.line === line)
    if (start < 0 || this.isDone) return
    this.clearWord()
    this.leftover = undefined
    const from = this.line
    this.words.forEach((word) => {
      if (word.line !== line && word.line !== from) return
      Object.assign(word, { ...UNTYPED, marks: [], typed: [], isFinished: false, time: 0, version: word.version + 1 })
      // Typed once more, the sentence counts anew. Until then, its mistakes stay.
      if (word.line === line && this.lines[line].isTyped) Object.assign(word, { mistakeCount: 0, wrongKeys: {}, isPeeked: false })
    })
    if (this.lines[line].isTyped) this.lines[line] = { correctCount: 0, wrongCount: 0, time: 0, isTyped: false }
    this.current = start
    this.events.onEnterLine?.(line)
    this.notify()
  }

  /** Goes on after a typed sentence, as the space does. */
  goOn() {
    if (!this.isLineTyped) return
    // The user can have gone back to correct an earlier word.
    const next = this.words.findIndex((word) => word.line > this.line)
    this.current = next < 0 ? this.words.length - 1 : next - 1
    this.finishWord()
  }

  private notify() {
    this.listeners.forEach((listener) => listener())
  }

  private isComplete(word: TyperWord): boolean {
    if (word.position >= word.characters.length) return true
    if (this.getSettings().isStrict) return false
    const hasLetters = word.start < word.end && isLetter(word.characters[word.start])
    return (word.position > 0 || !hasLetters) && !word.characters.slice(word.position).some(isLetter)
  }

  /** Takes a key that is right, but gives no letter yet or none any more, and one that completes a letter of more than one key. */
  private takePart(word: TyperWord, key: string): boolean {
    const rest = word.keysToPass > 0 && key !== ' ' ? readRestKey(word.characters[word.position - 1], key, word.keysToPass) : 'other'
    if (rest !== 'other') {
      if (rest === 'right') this.countKey(true)
      else this.events.onKey?.(true)
      word.keysToPass--
      if (word.keysToPass === 0) this.checkWord(word)
      // The keyboard shows the next one.
      this.notify()
      return true
    }
    word.keysToPass = 0

    const { isStrict } = this.getSettings()
    const place = isStrict ? word.position : word.characters.findIndex((other, index) => index >= word.position && isLetter(other))
    const expected: string | undefined = word.characters[place]
    const isInParts = expected !== undefined && splitLetter(expected).length > 1
    if (!isInParts && !word.open.spare && !keyOfHangul(key)) return false
    const reading = readLetterKey(expected, key, word.open, !isStrict)
    if (reading.kind === 'other') return false
    if (reading.kind === 'letter') {
      this.accept(word, place)
      word.open = reading.open
      return true
    }
    if (reading.kind === 'half') {
      this.goToPlace(word, place)
      this.countKey(true)
      // Taken back or given up, the keys before do not count.
      this.partTime = word.open.typed.length > 0 ? this.partTime + this.lastGap : this.lastGap
    } else this.events.onKey?.(true)
    word.open = reading.open
    word.version++
    this.notify()
    return true
  }

  /** The place in the word that the character fits, or -1. Without strict typing, punctuation can be left out. */
  private findMatch({ characters, position }: TyperWord, character: string): number {
    if (this.getSettings().isStrict) return toKey(characters[position]) === toKey(character) ? position : -1
    const isSame = (other: string) => toKey(other).toLowerCase() === toKey(character).toLowerCase()
    if (isSame(characters[position])) return position
    // "well known" is as good as "well-known".
    if (character === ' ' && characters[position] === '-') return position
    let next = position
    while (next < characters.length && !isLetter(characters[next])) next++
    return next > position && next < characters.length && isSame(characters[next]) ? next : -1
  }

  /** The place of the character that a wrong key was meant for. A letter is not meant for a quotation mark that can be left out. */
  private findAim({ characters, position }: TyperWord, character: string): number {
    if (this.getSettings().isStrict || !isLetter(character)) return position
    const next = characters.findIndex((other, index) => index >= position && isLetter(other))
    return next < 0 ? position : next
  }

  /**
   * The place where a wrong key shows. A key beside the hyphen of `well-known` stands for the hyphen, or all of `known` would be
   * wrong after it. A Korean letter never does.
   */
  private findWrongPlace(word: TyperWord, character: string, aim: number): number {
    const isBefore = word.position < word.start
    return isBefore || (keyOfHangul(character) !== undefined && isHangul(word.characters[aim])) ? aim : word.position
  }

  /** The punctuation before a letter can be left out. */
  private goToPlace(word: TyperWord, place: number) {
    while (word.position < place) word.marks[word.position++] = 'right'
  }

  private countKey(isRight: boolean) {
    const line = this.lines[this.word.line]
    // The keys after the last letter are not part of the result any more.
    if (!line.isTyped) isRight ? line.correctCount++ : line.wrongCount++
    this.events.onKey?.(isRight)
  }

  private accept(word: TyperWord, position: number) {
    this.countKey(true)
    const isStart = word.typed.length === 0
    const wasComplete = this.isComplete(word)
    this.goToPlace(word, position + 1)
    word.open = NO_OPEN_KEYS
    this.noteTyped(word, position)
    word.version++
    if (isStart) this.events.onStartWord?.(word)
    if (!wasComplete && this.isComplete(word)) this.events.onWordTyped?.(word)
    this.checkLine()
    this.notify()
  }

  private noteTyped(word: TyperWord, position: number) {
    word.typed.push({ position, gap: this.partTime + this.lastGap })
    this.partTime = 0
  }

  /** After the last key of a word that has a mistake in it. */
  private checkWord(word: TyperWord) {
    if (!this.isComplete(word)) return
    this.events.onWordTyped?.(word)
    this.checkLine()
  }

  private checkLine() {
    const word = this.word
    let next = this.current + 1
    while (this.words[next] && this.isMark(this.words[next])) next++
    const isLast = this.words[next]?.line !== word.line
    if (isLast && this.isComplete(word)) this.completeLine(word.line)
  }

  private completeLine(line: number) {
    const state = this.lines[line]
    if (state.isTyped) return
    state.isTyped = true
    const words = this.words.filter((word) => word.line === line)
    this.events.onLineTyped?.(line, {
      correctCount: state.correctCount,
      wrongCount: state.wrongCount,
      time: Math.round(state.time),
      mistakes: words
        .filter(({ mistakeCount, isPeeked }) => mistakeCount > 0 || isPeeked)
        .map((word) => ({ word: SentenceTyper.coreOf(word), count: word.mistakeCount, ...(word.isPeeked && { isPeeked: true }) })),
      words: words.map((word) => ({ word: SentenceTyper.coreOf(word), time: word.time })),
      keys: words.filter(({ typed }) => typed.length > 0).map((word) => toWordKeys(word, this.isCovered(word))),
    })
  }

  /** Whether it has no letters, such as a dash on its own. The space takes it along, and typing it is no mistake. */
  private isMark(word: TyperWord): boolean {
    return !this.getSettings().isStrict && !word.characters.some(isLetter)
  }

  private finishWord(isTakenAlong = false): void {
    const word = this.word
    if (!isTakenAlong) this.countKey(true)
    for (let i = word.position; i < word.characters.length; i++) word.marks[i] = isLetter(word.characters[i]) ? 'missed' : 'right'
    word.position = word.characters.length
    word.isFinished = true
    word.version++

    const next = this.words[this.current + 1]
    if (next?.line !== word.line) this.completeLine(word.line)
    if (!next) {
      this.isDone = true
      this.notify()
      this.events.onFinish?.()
      return
    }
    this.current++
    next.version++
    if (next.line === word.line && this.isMark(next)) return this.finishWord(true)
    if (next.line !== word.line) {
      // The sentence can be ahead already, when the user went back to an earlier one.
      if (next.position > 0 || next.isFinished || this.lines[next.line].isTyped) return this.goToLine(next.line)
      this.events.onEnterLine?.(next.line)
    } else this.events.onEnterWord?.(next)
    this.notify()
  }

  /** A letter after the end of the word: the space is missing. */
  private bump(word: TyperWord) {
    this.countKey(false)
    word.bumpCount++
    word.version++
    this.notify()
  }

  private miss(word: TyperWord, character: string, now: number) {
    this.countKey(false)
    word.mistakeCount++
    const aim = this.findAim(word, character)
    const place = this.findWrongPlace(word, character, aim)
    this.goToPlace(word, place)
    // A space too early is not a key next to the right one. The word counts as wrong all the same.
    if (character !== ' ') {
      word.wrongKeys[aim] = [...(word.wrongKeys[aim] ?? []), character]
    }
    if (word.mistakeCount >= MISTAKES_TO_SHOW && this.isHidden(word)) word.isPeeked = true
    this.reportDraft()
    const { open } = word
    word.open = NO_OPEN_KEYS

    if (this.getSettings().onMistake === 'continue') {
      if (character === ' ') {
        this.finishWord()
        return
      }
      const isStart = word.typed.length === 0
      Object.assign(word, readRest(word.characters[place], open))
      word.marks[place] = { typed: character }
      this.noteTyped(word, place)
      word.position++
      word.version++
      if (isStart) this.events.onStartWord?.(word)
      // The other keys of a wrong syllable are still to come.
      if (word.keysToPass === 0) this.checkWord(word)
      this.notify()
      return
    }

    this.partTime = 0
    // Before the user sees the mistake, the fingers often type some more letters. These are not further mistakes.
    word.marks[place] = { typed: character === ' ' ? '_' : character }
    const following = this.words.slice(this.current, this.current + 4).map(({ text }) => text)
    const rest = toKeys(Array.from(following.join(' ')).slice(place)).slice(open.typed.length + 1)
    this.leftover = { until: now + CLEAR_DELAY, max: now + MAX_LEFTOVER_TIME, rest }
    word.position++
    word.version++
    this.clearTimer = window.setTimeout(() => this.clearWord(), CLEAR_DELAY)
    this.notify()
  }

  /** Whether the word is on its way to be cleared. */
  isClearing(word: TyperWord): boolean {
    return this.clearTimer !== 0 && word === this.word
  }

  private clearWord() {
    if (!this.clearTimer) return
    window.clearTimeout(this.clearTimer)
    this.clearTimer = 0
    Object.assign(this.word, { ...UNTYPED, marks: [], typed: [], version: this.word.version + 1 })
    this.notify()
  }

  private isLeftover(character: string, gap: number, now: number): boolean {
    const { leftover } = this
    if (!leftover) return false
    const key = toKey(character).toLowerCase()
    const isExpected = leftover.rest[0] === key
    if (isExpected) leftover.rest = leftover.rest.slice(1)
    if (now < leftover.until) return true
    this.clearWord()

    const isRestart = toKeys(this.word.characters.slice(this.word.start, this.word.start + 1))[0] === key
    // In the same rhythm as before, the user has not seen the mistake yet. A new start comes after a pause.
    const hasSameRhythm = gap < Math.min(this.rhythm * 1.4, 320)
    if (now < leftover.max && (gap < 160 || (isExpected && (hasSameRhythm || (!isRestart && gap < 450))))) return true
    this.leftover = undefined
    return false
  }

  private reportDraft() {
    const { line } = this
    if (this.lines[line].isTyped) return
    const words = this.words
      .filter((word) => word.line === line)
      .map(({ mistakeCount, isPeeked, wrongKeys }, index) => ({
        index,
        mistakeCount,
        isPeeked,
        ...(Object.keys(wrongKeys).length > 0 && { wrongKeys }),
      }))
      .filter(({ mistakeCount, isPeeked }) => mistakeCount > 0 || isPeeked)
    this.events.onMistake?.(line, { wrongCount: this.lines[line].wrongCount, words })
  }
}
