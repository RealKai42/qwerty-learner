import type { IWordRecord } from '@/utils/db/record'
import type { Card } from 'ts-fsrs'
import { Rating, createEmptyCard, fsrs } from 'ts-fsrs'

/**
 * When a word comes back is worked out with FSRS, the algorithm that Anki uses, with the values that it has for everyone.
 * It counts in whole days: the second try on the same day changes nothing. No word stays away for more than a year.
 */
const scheduler = fsrs({ enable_fuzz: false, enable_short_term: false, maximum_interval: 365 })

/** From this many days on, a word is familiar enough to be typed from memory. It is so after two days in a row with the right answer. */
export const SPELL_STABILITY = 7

/** What a day has shown about a word. */
export type DayResult = {
  day: number
  isRecalled: boolean
  /** The word came to mind, but late, see `isSlowRecall`. */
  isSlow?: boolean
}

export type CardState = {
  card: Card
  /** Local days, see `toDay`. */
  lastDay: number
  dueDay: number
}

/** Noon, so that no change of the clock moves a day. The date only counts the days. */
const toDate = (day: number) => new Date(day * 86_400_000 + 43_200_000)

/** The state after one more answer. `undefined` stands for a word that was never asked. */
export function answer(state: CardState | undefined, day: number, isRecalled: boolean, isSlow = false): CardState {
  const rating = !isRecalled ? Rating.Again : isSlow ? Rating.Hard : Rating.Good
  const next = scheduler.next(state?.card ?? createEmptyCard(toDate(day)), toDate(day), rating).card
  return { card: next, lastDay: day, dueDay: day + Math.max(1, next.scheduled_days) }
}

/** The state after all results. They are in the order of the days, one for each day. */
export function replay(results: readonly DayResult[]): CardState | undefined {
  let state: CardState | undefined
  for (const { day, isRecalled, isSlow } of results) state = answer(state, day, isRecalled, isSlow)
  return state
}

/** In how many days the word would come back after each of the two answers. */
export function previewDays(state: CardState | undefined, today: number): { forgotten: number; recalled: number } {
  const daysAfter = (isRecalled: boolean) => answer(state, today, isRecalled).dueDay - today
  return { forgotten: daysAfter(false), recalled: daysAfter(true) }
}

/** How likely it is that the user still knows the word, from 0 to 1. */
export const getRecallChance = ({ card }: CardState, today: number): number => scheduler.get_retrievability(card, toDate(today), false)

export const isReadyToSpell = (state: CardState | undefined): boolean => state !== undefined && state.card.stability >= SPELL_STABILITY

type PracticeRecord = Pick<IWordRecord, 'wrongCount' | 'isPeeked' | 'dictation' | 'isListening'>

/**
 * Whether practice in the chapters has shown that the user remembers the word. Typing a word that is in view shows nothing, and
 * neither does spelling it from its sound: the user may not know what it means.
 * One wrong key can be a slip of the finger, as on the cards.
 */
export function readRecall({ wrongCount, isPeeked, dictation, isListening }: PracticeRecord): boolean | undefined {
  if (!dictation || isListening) return undefined
  return !isPeeked && wrongCount <= 1
}

/** What the practice in the chapters says about one word. */
export type WordHistory = {
  /** The first day that the word was typed on. */
  firstDay: number
  lastDay: number
  /** The first result of each day that the word was typed from memory, in the order of the days. */
  results: DayResult[]
}

/** Adds a record of the practice. After a merge, older records come behind newer ones. */
export function addPractice(old: WordHistory | undefined, record: PracticeRecord, day: number, isSlow = false): WordHistory {
  const isRecalled = readRecall(record)
  const results = old?.results ?? []
  const history = { firstDay: Math.min(old?.firstDay ?? day, day), lastDay: Math.max(old?.lastDay ?? day, day), results }
  if (isRecalled === undefined || results.some((other) => other.day === day)) return history
  const result: DayResult = { day, isRecalled, ...(isRecalled && isSlow && { isSlow }) }
  // Nearly always it is the last place.
  let place = results.length
  while (place > 0 && results[place - 1].day > day) place--
  return { ...history, results: [...results.slice(0, place), result, ...results.slice(place)] }
}

/**
 * The results that count. On the day that the user has met the word, it was in view a moment before. `firstCardDay` is the first
 * day that it was on a card, which can be before the first typing.
 */
export const getPracticeResults = ({ firstDay, results }: WordHistory, firstCardDay = firstDay): DayResult[] =>
  results.filter(({ day }) => day > Math.min(firstDay, firstCardDay))

/** The results of both places. The answer on a card counts more than the typing in a chapter on the same day. */
export function uniteResults(practiced: readonly DayResult[], graded: readonly DayResult[]): DayResult[] {
  if (graded.length === 0) return [...practiced]
  const byDay = new Map([...practiced, ...graded].map((result) => [result.day, result]))
  return Array.from(byDay.values()).sort((a, b) => a.day - b.day)
}
