import type { SentenceMode } from './sentences'

/* How the user learns the words of an article before reading it. It is kept with the place in the article. */

/**
 * `new`: the words are still being chosen. Then it goes through each section: its `words`, the `result`, its `text`, and
 * after the last one the `end`. `typing` is from before the text could be read too.
 */
export type StudyStep = 'new' | 'typing' | 'words' | 'result' | 'text' | 'end'
const STEPS: StudyStep[] = ['new', 'typing', 'words', 'result', 'text', 'end']

/** A word to learn, where the article has it first. What it means is in the dictionary of the article. */
export type StudyWord = {
  /** As the dictionary has it. */
  name: string
  /** The id of the sentence. */
  line: number
  at: number
  /** As it is written there. */
  form: string
}

/** What the user has changed about the words that the site has chosen. The words are known by their small letters. */
export type StudyChoice = {
  added: string[]
  removed: string[]
  meanings: Record<string, string>
}

/** The text can be read, or typed sentence by sentence. The user can change from one to the other at any place. */
export type TextView = 'read' | 'type'

/** What the results say after the last section. As `Outcome` in the pages. */
export type StudyEnd = {
  round: string
  mode: SentenceMode
  kind: 'finished' | 'read'
  before?: { wpm: number; accuracy: number }
  /** The words that were hard to type have been learned since. */
  isPracticed?: boolean
}

export interface IStudy {
  step: StudyStep
  /** How the text is open. */
  view?: TextView
  /** The user goes on without the words. They are still offered. */
  isWithoutWords?: boolean
  end?: StudyEnd
  /** While the words are chosen: the step that comes back when the user leaves without a choice. */
  before?: StudyStep
  /** The dictionary of the user with the words. Its chapters are the sections. */
  dict?: string
  /** The id of the first sentence of each section. `null` for a section at the end that has none any more. */
  starts: (number | null)[]
  /** The section that the user is in. */
  unit: number
  words: StudyWord[]
  /** Of each word that was practiced, by its name. */
  results: Record<string, 'ok' | 'missed'>
  /** For someone who reads first: the words that may be new. They are only marked in the text. */
  marks?: string[]
  /** The words that the user has looked up while reading, and has not learned. */
  looked?: StudyWord[]
  /** Some words out of their order: the ones that were looked up, or all of them once more. */
  extra?: string[]
  /** After these words, the user goes on where the reading was. */
  isPaused?: boolean
  /** The words that are left of this practice, and those that were not remembered. */
  play?: { pass: 1 | 2; queue: string[]; missed: string[] }
  /** The sentence at the top of the page while reading. */
  seen?: number
  /** Only as long as the words are being chosen. */
  choice?: StudyChoice
  /** How many words are chosen so far, for the list of the articles. */
  count?: number
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isId = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0
const isText = (value: unknown): value is string => typeof value === 'string'
const isTexts = (value: unknown) => Array.isArray(value) && value.every(isText)
const isOptional = (value: unknown, isRight: (value: unknown) => boolean) => value === undefined || isRight(value)
const isWord = (value: unknown) =>
  isObject(value) && isText(value.name) && value.name !== '' && isId(value.line) && isId(value.at) && isText(value.form)
const isWords = (value: unknown) => Array.isArray(value) && value.every(isWord)

/** Not from `./sentences`, which needs a browser. */
const MODES: readonly unknown[] = ['copy', 'cloze', 'translation', 'dictation'] satisfies SentenceMode[]

const isEnd = (value: unknown) =>
  isObject(value) &&
  isText(value.round) &&
  MODES.includes(value.mode) &&
  (value.kind === 'finished' || value.kind === 'read') &&
  isOptional(value.before, (score) => isObject(score) && isId(score.wpm) && isId(score.accuracy))

/** It can come from a backup or from another version of the site. */
export const isStudy = (value: unknown): value is IStudy =>
  isObject(value) &&
  STEPS.includes(value.step as StudyStep) &&
  isOptional(value.before, (step) => STEPS.includes(step as StudyStep)) &&
  isOptional(value.view, (view) => view === 'read' || view === 'type') &&
  isOptional(value.end, isEnd) &&
  isOptional(value.isWithoutWords, (isWithout) => typeof isWithout === 'boolean') &&
  isOptional(value.dict, isText) &&
  Array.isArray(value.starts) &&
  value.starts.every((start) => start === null || isId(start)) &&
  Number.isInteger(value.unit) &&
  isId(value.unit) &&
  isWords(value.words) &&
  isObject(value.results) &&
  Object.values(value.results).every((result) => result === 'ok' || result === 'missed') &&
  isOptional(value.marks, isTexts) &&
  isOptional(value.looked, isWords) &&
  isOptional(value.extra, isTexts) &&
  isOptional(value.seen, isId) &&
  isOptional(value.count, isId) &&
  isOptional(value.play, (play) => isObject(play) && (play.pass === 1 || play.pass === 2) && isTexts(play.queue) && isTexts(play.missed)) &&
  isOptional(
    value.choice,
    (choice) =>
      isObject(choice) &&
      isTexts(choice.added) &&
      isTexts(choice.removed) &&
      isObject(choice.meanings) &&
      Object.values(choice.meanings).every(isText),
  )
