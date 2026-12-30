import type { IWordRecord } from '@/utils/db/record'

/**
 * A word that comes to mind so late is not known well, in milliseconds. In studies of typed vocabulary, the first key of a right
 * answer comes after about 4 seconds, and only one in twenty answers takes longer than 6.
 */
const SLOW_TIME = 6000
/** Someone who reads the example first, or looks for the keys, is late with every word. Slow is so many times later than usual. */
const SLOW_FACTOR = 2
/** Nobody thinks about a word for so long. The user was away, and the time says nothing, in milliseconds. */
const AWAY_TIME = 30_000
/** The usual time is the one of so many words before. With fewer than the minimum, it is not known yet. */
const USUAL_COUNT = 20
const MIN_USUAL_COUNT = 5

type TypedRecord = Pick<IWordRecord, 'timing' | 'firstKeyTime' | 'isPeeked' | 'dictation' | 'isListening'>

/**
 * The longest time that the user has thought about a word: before its first letter, or in the middle of it. Missing when it says
 * nothing. A word in view needs no thought, one that is only heard has to be heard first, and one that was looked up is forgotten.
 */
export function getThinkingTime({ timing, firstKeyTime = 0, isPeeked, dictation, isListening }: TypedRecord): number | undefined {
  if (!dictation || isListening || isPeeked) return undefined
  const time = timing.reduce((longest, gap) => Math.max(longest, gap), firstKeyTime)
  return time > 0 && time <= AWAY_TIME ? time : undefined
}

/** Whether the word came to mind late. `others` are the times of other words. */
export function isSlowRecall(time: number | undefined, others: readonly number[]): boolean {
  if (time === undefined || time < SLOW_TIME) return false
  if (others.length < MIN_USUAL_COUNT) return true
  const usual = [...others].sort((a, b) => a - b)[Math.floor(others.length / 2)]
  return time >= usual * SLOW_FACTOR
}

/** Goes through the records in their order, and tells for each one whether the word came to mind late. */
export function createSlowRecallReader(): (record: TypedRecord) => boolean {
  const times: number[] = []
  return (record) => {
    const time = getThinkingTime(record)
    const isSlow = isSlowRecall(time, times)
    // Without the time before the first letter, as after a break, it is not the usual one.
    if (time !== undefined && record.firstKeyTime !== undefined) times.push(time)
    if (times.length > USUAL_COUNT) times.shift()
    return isSlow
  }
}
