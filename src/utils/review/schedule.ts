import type { LanguageType } from '@/typings'
import type { IWordRecord } from '@/utils/db/record'

/** Days until the next review, after each review in a row without a mistake. After the last one the word is learned. */
export const REVIEW_INTERVALS = [1, 2, 4, 7, 15, 30]

type Step = {
  /** The position in REVIEW_INTERVALS. */
  step: number
  /** A local day, see `toDay`. Infinity once the word is learned. */
  dueDay: number
}

export type WordSchedule = Step & {
  word: string
  language: LanguageType
  /** The dictionary where the word was practiced last. */
  dict: string
  /** The other dictionaries where it was practiced, the last one first. */
  otherDicts?: string[]
  lastDay: number
  /** Whether the last day had a mistake, or a look at the answer. */
  hasFailed: boolean
  /** Whether the word came to mind late on the last day, see `isSlowRecall`. */
  isSlow?: boolean
  mistakeCount: number
  /** The step before the last day. All practice of one day counts once, and one mistake is enough to fail it. */
  before?: Step
}

/** The number of a day in the time zone of the user. */
export function toDay(time: Date): number {
  return Math.floor(time.getTime() / 86_400_000 - time.getTimezoneOffset() / 1440)
}

/**
 * The time of a record, in seconds. When it lies in the future, the clock was wrong, and the word would stay out of the
 * reviews until that day. The records are in the order of the practice, so the one before it is the best guess.
 * Returns `undefined` when there is none.
 */
export function correctTime(timeStamp: number, previous: number | undefined): number | undefined {
  // Up to a day ahead can be a small correction of the clock.
  return timeStamp * 1000 > Date.now() + 86_400_000 ? previous : timeStamp
}

export function getScheduleKey(language: LanguageType, word: string): string {
  return `${language}/${word}`
}

/**
 * The schedule of a word after one more practice record. `hasFailedDay` is the answer on a card of that day. It counts more than
 * the typing, where one wrong key can be a slip of the finger. `isSlow` says that the word came to mind late.
 */
export function addRecord(
  old: WordSchedule | undefined,
  { word, dict, timeStamp, wrongCount, isPeeked }: Pick<IWordRecord, 'word' | 'dict' | 'timeStamp' | 'wrongCount' | 'isPeeked'>,
  language: LanguageType,
  hasFailedDay?: boolean,
  isSlow = false,
): WordSchedule {
  const day = toDay(new Date(timeStamp * 1000))
  const isSameDay = old !== undefined && day <= old.lastDay
  const before = isSameDay ? old.before : old && { step: old.step, dueDay: old.dueDay }
  const lastDay = isSameDay ? old.lastDay : day
  const hasFailed = hasFailedDay ?? (wrongCount > 0 || !!isPeeked || (isSameDay && old.hasFailed))
  const isSlowDay = isSlow || (isSameDay && !!old.isSlow)

  return {
    ...getNextStep(before, lastDay, hasFailed, isSlowDay),
    word,
    language,
    dict,
    otherDicts: old && old.dict !== dict ? [old.dict, ...(old.otherDicts ?? []).filter((other) => other !== dict)] : old?.otherDicts,
    lastDay,
    hasFailed,
    ...(isSlowDay && { isSlow: true }),
    mistakeCount: (old?.mistakeCount ?? 0) + wrongCount,
    before,
  }
}

function getNextStep(before: Step | undefined, day: number, hasFailed: boolean, isSlow = false): Step {
  if (!before || hasFailed) return { step: 0, dueDay: day + REVIEW_INTERVALS[0] }
  // Practice ahead of time does not show that the word is still known on the due day.
  if (day < before.dueDay) return before
  // A word that came to mind late is not ready for a longer time yet. It comes back after the same time once more.
  const step = isSlow ? before.step : before.step + 1
  return { step, dueDay: step < REVIEW_INTERVALS.length ? day + REVIEW_INTERVALS[step] : Infinity }
}

/** The step of a word after all days that it was practiced on, in their order, see `WordSchedule`. */
export function getStep(days: readonly { day: number; hasFailed: boolean }[]): number {
  let step: Step | undefined
  for (const { day, hasFailed } of days) step = getNextStep(step, day, hasFailed)
  return step?.step ?? 0
}

/** A failed word goes before the other words that were due up to this many days later. */
const FAILED_BONUS_DAYS = 3

/**
 * The words to review, most useful first. Recent words come before old ones: after a long break or for a user from
 * before the reviews, thousands of words are due, and the recent ones can still be saved from being forgotten.
 */
export function sortDueWords(words: WordSchedule[]): WordSchedule[] {
  const priorityOf = ({ dueDay, hasFailed }: WordSchedule) => dueDay + (hasFailed ? FAILED_BONUS_DAYS : 0)
  return [...words].sort((a, b) => priorityOf(b) - priorityOf(a) || b.mistakeCount - a.mistakeCount)
}

/** How many days in a row have practice, up to today. Before the first practice of today, yesterday still counts. */
export function countStreak(days: ReadonlySet<number>, today: number): number {
  let day = days.has(today) ? today : today - 1
  let count = 0
  while (days.has(day)) {
    count += 1
    day -= 1
  }
  return count
}
