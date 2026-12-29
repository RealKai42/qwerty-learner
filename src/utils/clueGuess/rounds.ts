import type { Question, WordResult } from './game'
import { TIERS } from './game'

/** Five words at a time. */
export type QuestionBank = {
  /** The day of the first round of `daily`, as `YYYY-MM-DD`. */
  start: string
  /** One round for each day. New ones are only ever added at the end, so that nobody's day changes with an update. */
  daily: string[][]
  /** For those who want more. */
  extra: string[][]
  questions: (Question & BookData)[]
}

/** What the word book needs of a word. */
export type BookData = { cefr: string; dict: string; trans: string[]; usphone: string; ukphone: string }

export const ROUND_LENGTH = 5

const DAY = 24 * 60 * 60 * 1000
/** The day changes at midnight in Beijing, for everyone at the same moment. China has no summer time. */
const BEIJING = 8 * 60 * 60 * 1000

export const getDay = (now: number) => new Date(now + BEIJING).toISOString().slice(0, 10)
export const getNextDayAt = (now: number) => (Math.floor((now + BEIJING) / DAY) + 1) * DAY - BEIJING

/** Which round of `daily` a day has. After the last one, it starts over. */
export function getDailyIndex({ start, daily }: Pick<QuestionBank, 'start' | 'daily'>, day: string): number {
  const passed = Math.round((Date.parse(day) - Date.parse(start)) / DAY)
  return ((passed % daily.length) + daily.length) % daily.length
}

/** The results of each round by its key. A round that is not finished has fewer than its words. */
export type Rounds = Record<string, WordResult[]>

export type Round = { key: string; words: string[]; isDaily: boolean }

/** The key has the day, so that the same words are new when they come round again. */
export const getDailyRound = (bank: QuestionBank, day: string): Round => ({
  key: day,
  words: bank.daily[getDailyIndex(bank, day)],
  isDaily: true,
})

/** A round is known by its first word: its place in the file can change. */
const toExtra = (words: string[]): Round => ({ key: `more-${words[0]}`, words, isDaily: false })

export const isDone = ({ key, words }: Round, rounds: Rounds) => (rounds[key]?.length ?? 0) >= words.length

/**
 * The next round after the one of the day: first the one that was left, then the extra ones, then the days that were missed.
 * The words of the days to come are not given away. Without one, everything has been played.
 */
export function getNextRound(bank: QuestionBank, day: string, rounds: Rounds): Round | undefined {
  const seen = new Set(Object.values(rounds).flatMap((results) => results.map(({ word }) => word)))
  const today = getDailyIndex(bank, day)
  const passed = Math.max(0, Math.round((Date.parse(day) - Date.parse(bank.start)) / DAY))
  const missed = bank.daily.slice(0, passed).filter((_, index) => index !== today)
  const candidates = [...bank.extra, ...missed].map(toExtra)
  const isStarted = ({ key }: Round) => !!rounds[key]
  return (
    candidates.find((round) => isStarted(round) && !isDone(round, rounds)) ??
    // A day that was played has its results under the day.
    candidates.find((round) => !isStarted(round) && !round.words.every((word) => seen.has(word)))
  )
}

const isResult = (value: unknown): value is WordResult => {
  const { word, isGuessed, hints, tier } = (value ?? {}) as Partial<WordResult>
  return typeof word === 'string' && typeof isGuessed === 'boolean' && typeof hints === 'number' && TIERS.some((known) => known === tier)
}

/** Reads the results from the browser or a backup, which can be broken. */
export function parseRounds(value: unknown): Rounds {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, WordResult[]] => Array.isArray(entry[1]) && entry[1].length > 0 && entry[1].every(isResult),
    ),
  )
}

/** What the other results have more of: a round that is not here, or that got further there. What is here is never lost. */
export function findNewRounds(own: Rounds, other: Rounds): Rounds {
  return Object.fromEntries(Object.entries(other).filter(([key, results]) => results.length > (own[key]?.length ?? 0)))
}
