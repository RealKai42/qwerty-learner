import type { Blank, LineDraft, LineTyper, TyperEvents, TyperLine } from '../SentenceTyper'
import { MAX_KEY_GAP, MAX_WORD_GAP, MISTAKES_TO_HINT, MISTAKES_TO_SHOW, findCore, isInBlanks, isLetterMistakes } from '../SentenceTyper'
import type { Press } from '@/pages/Typing/phone/Fingers'
import type { TypeResult } from '@/pages/Typing/phone/WordTyping'
import { WordTyping, createRhythm, isKeyLetter, toPlain } from '@/pages/Typing/phone/WordTyping'
import type { LetterMistakes } from '@/utils/db/record'
import type { WordKeys } from '@/utils/db/sentences'

/** So soon after the last letter, another one is no wish to go on, and the same one is a finger that bounced. In milliseconds. */
const END_TIME = 350

export type PhoneTextWord = {
  text: string
  line: number
  characters: string[]
  /** The part between the punctuation around the word. */
  start: number
  end: number
  /** Without any, such as a number or a dash, it comes by itself. */
  hasKeys: boolean
  isCovered: boolean
  typing: WordTyping
  /** Time spent on the word, in milliseconds. */
  time: number
  /** Changes whenever the word has to be drawn again. */
  version: number
  /** Changes whenever the word has to shake. */
  shakeCount: number
}

type LineState = { time: number; isTyped: boolean; isTouched: boolean }

/**
 * Sentences on the keys of a phone, which have no space bar: a typed word leads to the next one, and a typed sentence
 * waits for the first letter of the next. In a word, the rules are the ones of the practice of the words.
 */
export class PhoneTyper implements LineTyper {
  readonly words: PhoneTextWord[]
  readonly wordsByLine: PhoneTextWord[][]
  isPeeking = false
  isDone = false
  /** The wrong letter that is on show for a moment. */
  wrong: { word: PhoneTextWord; at: number; letter: string } | undefined

  private readonly states: LineState[]
  private readonly listeners = new Set<() => void>()
  private readonly rhythm = createRhythm()
  private readonly numbers = new Map<PhoneTextWord, number>()
  private current = 0
  private lastKeyAt: number | undefined
  private end = { at: 0, letter: '' }

  /** `defer` puts off what the page does about a key until the letter is on the screen. It keeps the order. */
  constructor(
    private readonly lines: TyperLine[],
    private readonly events: TyperEvents,
    private readonly defer: (task: () => void) => void,
  ) {
    this.states = lines.map(() => ({ time: 0, isTyped: false, isTouched: false }))
    this.wordsByLine = lines.map(({ text }, line) =>
      text
        .split(/\s+/)
        .filter(Boolean)
        .map((part, index): PhoneTextWord => {
          const characters = part.split('')
          const hasKeys = characters.some(isKeyLetter)
          const word = {
            text: part,
            line,
            characters,
            ...findCore(characters),
            hasKeys,
            time: 0,
            version: 0,
            shakeCount: 0,
          }
          const isCovered = hasKeys && this.isInCover(word, index)
          return { ...word, isCovered, typing: this.createTyping(part, isCovered) }
        }),
    )
    this.words = this.wordsByLine.flat()
    this.words.forEach((word, index) => this.numbers.set(word, index))
    this.current = this.firstOf(0)
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  destroy() {
    this.listeners.clear()
  }

  get word(): PhoneTextWord {
    return this.words[this.current]
  }

  get line(): number {
    return this.word.line
  }

  /** Changes when the user goes on to another word, or is at the end of a sentence. */
  get place(): string {
    return `${this.current} ${this.isLineTyped}`
  }

  get hasBegunWord(): boolean {
    return this.word.typing.times.length > 0
  }

  /** Whether the current sentence only waits for the next one. */
  get isLineTyped(): boolean {
    return this.states[this.line].isTyped
  }

  isTyped(line: number): boolean {
    return this.states[line].isTyped
  }

  /** The word that the next letter is for: after a sentence, the first one of the next. */
  get dueWord(): PhoneTextWord | undefined {
    if (!this.isLineTyped) return this.word
    return this.line + 1 < this.lines.length ? this.words[this.firstOf(this.line + 1)] : undefined
  }

  /** What the keys are read for. */
  get due(): WordTyping {
    return (this.dueWord ?? this.word).typing
  }

  isCovered(word: { text: string; line: number }): boolean {
    return (word as PhoneTextWord).isCovered
  }

  /** Whether the word is behind the user, or part of a typed sentence. */
  isPassed(word: PhoneTextWord): boolean {
    if (word.typing.isDone || this.states[word.line].isTyped) return true
    return !word.hasKeys && word.line === this.line && this.numberOf(word) < this.current
  }

  /** How many letters of a covered word are in view: after some mistakes, or while the user peeks. */
  getShownLength(word: PhoneTextWord): number {
    const { typing } = word
    if (!word.isCovered || typing.isShown || this.isPassed(word) || (this.isPeeking && word === this.word)) return Infinity
    return typing.forgottenCount >= MISTAKES_TO_HINT ? 1 : 0
  }

  /** Whether the keyboard may show the next key without giving a hidden letter away. */
  get isDueGiven(): boolean {
    const word = this.dueWord
    return !!word && word.typing.at - word.start < this.getShownLength(word)
  }

  /** Changes with everything that the keyboard shows of the next key. */
  get nextKeys(): string {
    const { due, at, dueHangul } = this.due
    return `${this.place} ${this.isDueGiven} ${at} ${due} ${dueHangul?.letter} ${dueHangul?.isAgain}`
  }

  /** The keys and the time of the current sentence so far, while it is being typed. */
  get progress() {
    const { line } = this
    const { time, isTyped } = this.states[line]
    const { correctCount, wrongCount } = this.count(line)
    if (isTyped || correctCount + wrongCount === 0) return undefined
    return { line, correctCount, wrongCount, time: Math.round(time) }
  }

  get lineShare(): number {
    if (this.isLineTyped) return 1
    const words = this.wordsByLine[this.line]
    const total = words.reduce((sum, { characters }) => sum + characters.length, 0)
    const typed = words.reduce(
      (sum, word) => sum + (this.isPassed(word) ? word.characters.length : word === this.word && this.hasBegunWord ? word.typing.at : 0),
      0,
    )
    return typed / total
  }

  /** Hides more words in the sentences after the current one. */
  addBlanks(line: number, blanks: Blank[]) {
    this.lines[line] = { ...this.lines[line], blanks: [...this.lines[line].blanks, ...blanks] }
    this.wordsByLine[line].forEach((word, index) => {
      if (word.isCovered || !word.hasKeys || !this.isInCover(word, index)) return
      word.isCovered = true
      this.startAnew(word)
    })
    this.notify()
  }

  restoreDraft(line: number, draft: LineDraft) {
    draft.words.forEach(({ index, mistakeCount, isPeeked, wrongKeys }) => {
      const word = this.wordsByLine[line][index]
      if (!word) return
      word.typing.restoreMistakes(mistakeCount, isLetterMistakes(wrongKeys) ? wrongKeys : {}, isPeeked)
      word.version++
    })
    this.notify()
  }

  type({ letter, isFacing, isHardware }: Pick<Press, 'letter' | 'isFacing' | 'isHardware'>, now: number): TypeResult['kind'] {
    if (this.isDone || !letter) return 'none'
    if (this.isLineTyped) {
      const isFirst = letter === this.dueWord?.typing.due
      if (now - this.end.at < END_TIME && (!isFirst || letter === this.end.letter)) return 'ignored'
      this.goOn()
      // Any letter goes on. When the next sentence is still to be heard, nobody can know its first one.
      if (!isFirst) return 'none'
    }

    const { word } = this
    const state = this.states[word.line]
    const wasBegun = this.hasBegunWord
    const result = word.typing.type(letter, now, { isFacing })
    if (result.kind === 'none' || result.kind === 'ignored') return result.kind
    if (this.lastKeyAt !== undefined) {
      const gap = now - this.lastKeyAt
      state.time += Math.min(gap, MAX_KEY_GAP)
      word.time += Math.min(gap, MAX_WORD_GAP)
    }
    this.lastKeyAt = now
    if (!isHardware) state.isTouched = true
    this.wrong = undefined
    word.version++

    if (result.kind === 'right') {
      if (!wasBegun) this.emit('onStartWord', word)
      if (result.isDone) this.finishWord(letter, now)
    } else {
      word.shakeCount++
      if (result.kind === 'wrong') {
        this.wrong = { word, at: result.at, letter: result.letter }
        this.emit('onKey', false)
        this.reportDraft()
      }
    }
    this.notify()
    return result.kind
  }

  clearWrong() {
    if (!this.wrong) return
    this.wrong.word.version++
    this.wrong = undefined
    this.notify()
  }

  setPeeking(isPeeking: boolean) {
    if (this.isDone || this.isPeeking === isPeeking) return
    this.isPeeking = isPeeking
    const { word } = this
    if (isPeeking && word.isCovered && !this.isPassed(word)) {
      word.typing.peek()
      this.reportDraft()
    }
    word.version++
    this.notify()
  }

  /** Goes to the start of a sentence. The mistakes stay, unless it is typed already. Then it counts anew. */
  goToLine(line: number) {
    if (!this.wordsByLine[line] || this.isDone) return
    const from = this.line
    if (from !== line && !this.states[from].isTyped) this.restart(from)
    if (this.states[line].isTyped) {
      this.states[line] = { time: 0, isTyped: false, isTouched: false }
      this.wordsByLine[line].forEach((word) => this.startAnew(word))
    } else this.restart(line)
    this.words[this.current].version++
    this.current = this.firstOf(line)
    this.word.version++
    this.isPeeking = false
    this.wrong = undefined
    this.lastKeyAt = undefined
    this.emit('onEnterLine', line)
    this.notify()
  }

  /** Goes on after a typed sentence. */
  goOn() {
    if (!this.isLineTyped || this.isDone) return
    if (this.line + 1 < this.lines.length) return this.goToLine(this.line + 1)
    this.isDone = true
    this.emit('onFinish')
    this.notify()
  }

  private finishWord(letter: string, now: number) {
    const { word } = this
    // A finger that stays down asked for this word, not for the ones after it.
    this.isPeeking = false
    this.emit('onWordTyped', word)
    let next = this.current + 1
    while (this.words[next]?.line === word.line && !this.words[next].hasKeys) this.words[next++].version++
    const nextWord = this.words[next]
    if (nextWord?.line === word.line) {
      this.current = next
      nextWord.version++
      this.emit('onEnterWord', nextWord)
      return
    }

    const { line } = word
    const words = this.wordsByLine[line]
    const state = this.states[line]
    state.isTyped = true
    this.end = { at: now, letter }
    // The first letter of the next sentence is due.
    if (this.dueWord) this.dueWord.version++
    this.emit('onLineTyped', line, {
      ...this.count(line),
      time: Math.round(state.time),
      mistakes: words
        .filter(({ typing }) => typing.wrongCount > 0 || typing.isPeeked)
        .map((word) => ({ word: coreOf(word), count: word.typing.wrongCount, ...(word.typing.isPeeked && { isPeeked: true }) })),
      words: words.map((word) => ({ word: coreOf(word), time: word.time })),
      keys: words.filter(({ hasKeys }) => hasKeys).map(toWordKeys),
      ...(state.isTouched && { isPhone: true }),
    })
  }

  private count(line: number) {
    const sum = (get: (typing: WordTyping) => number) => this.wordsByLine[line].reduce((total, { typing }) => total + get(typing), 0)
    return { correctCount: sum(({ rightCount }) => rightCount), wrongCount: sum(({ wrongCount }) => wrongCount) }
  }

  private isInCover(
    { characters, start, end, line }: Pick<PhoneTextWord, 'characters' | 'start' | 'end' | 'line'>,
    index: number,
  ): boolean {
    const { hides, blanks } = this.lines[line]
    return hides === 'all' || (hides === 'blanks' && isInBlanks(blanks, characters.slice(start, end), index))
  }

  private createTyping(text: string, isCovered: boolean): WordTyping {
    return new WordTyping(text, !isCovered, this.rhythm, undefined, MISTAKES_TO_SHOW)
  }

  private startAnew(word: PhoneTextWord) {
    Object.assign(word, { typing: this.createTyping(word.text, word.isCovered), time: 0, version: word.version + 1 })
  }

  private restart(line: number) {
    this.wordsByLine[line].forEach((word) => {
      word.typing.restart()
      word.time = 0
      word.version++
    })
  }

  /** Numbers at the start of a sentence come by themselves. */
  private firstOf(line: number): number {
    const start = this.numberOf(this.wordsByLine[line][0])
    const first = this.wordsByLine[line].findIndex(({ hasKeys }) => hasKeys)
    return start + Math.max(first, 0)
  }

  private numberOf(word: PhoneTextWord): number {
    return this.numbers.get(word) ?? -1
  }

  private reportDraft() {
    const { line } = this
    this.emit('onMistake', line, {
      wrongCount: this.count(line).wrongCount,
      words: this.wordsByLine[line].flatMap(({ typing }, index) => {
        const { wrongCount, isPeeked, mistakes } = typing
        if (wrongCount === 0 && !isPeeked) return []
        return { index, mistakeCount: wrongCount, isPeeked, ...(wrongCount > 0 && { wrongKeys: structuredClone(mistakes) }) }
      }),
    })
  }

  private emit<Name extends keyof TyperEvents>(name: Name, ...values: Parameters<NonNullable<TyperEvents[Name]>>) {
    const handler = this.events[name] as ((...values: unknown[]) => void) | undefined
    if (!handler) return
    // Before the page is there, no letter waits to be drawn.
    if (this.listeners.size === 0) handler(...values)
    else this.defer(() => handler(...values))
  }

  private notify() {
    this.listeners.forEach((listener) => listener())
  }
}

/** The letters of a word without the punctuation around it. */
const coreOf = ({ characters, start, end }: PhoneTextWord) => characters.slice(start, end).join('')

/** In the form of the records of a computer: only the letters that have a key, and the wrong keys by their place among them. */
function toWordKeys({ characters, typing, isCovered }: PhoneTextWord): WordKeys {
  const places = characters.flatMap((character, index) => (isKeyLetter(character) ? index : []))
  const mistakes: LetterMistakes = {}
  places.forEach((place, index) => {
    if (typing.mistakes[place]?.length) mistakes[index] = typing.mistakes[place]
  })
  return {
    word: places.map((place) => toPlain(characters[place])).join(''),
    timing: places.slice(1).map((place, index) => Math.round(Math.min(typing.times[place] - typing.times[places[index]], MAX_WORD_GAP))),
    ...(Object.keys(mistakes).length > 0 && { mistakes }),
    ...(isCovered && { isHidden: true as const }),
  }
}
