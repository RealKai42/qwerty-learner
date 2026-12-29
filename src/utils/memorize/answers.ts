import type { ICardRecord } from '@/utils/db/cards'
import { toDay } from '@/utils/review/schedule'

/** An answer that counts, with its time in seconds and its day. */
export type GivenAnswer = Pick<ICardRecord, 'word' | 'dict' | 'timeStamp' | 'isRecalled' | 'askedAs'> & { day: number }

/** A forgotten word that is asked again so soon after midnight, in seconds, is still the second try of the day before. */
const NIGHT = 4 * 3600
const DAY = 86_400

/**
 * The answers that the user has not taken back, oldest first. The time of one can lie in the future, because the clock was
 * wrong. Nobody knows when it was, only that it was before now. It goes to the first day with cards, so that the word comes
 * back soon and is not counted as one of today.
 */
export function readGivenAnswers(records: readonly ICardRecord[], now = Date.now() / 1000): GivenAnswer[] {
  const undone = new Set(records.map(({ undoes }) => undoes))
  const given = records.filter(({ id, undoes }) => !undoes && !undone.has(id))
  // Up to a day ahead can be a small correction of the clock.
  const isPossible = ({ timeStamp }: ICardRecord) => timeStamp <= now + DAY
  const possible = given.filter(isPossible).sort((a, b) => a.timeStamp - b.timeStamp)
  const first = Math.min(possible[0]?.timeStamp ?? now, now - DAY)
  const moved = given.filter((record) => !isPossible(record)).map((record) => ({ ...record, timeStamp: first }))

  const last = new Map<string, GivenAnswer>()
  return [...moved, ...possible].map(({ word, dict, timeStamp, isRecalled, askedAs }) => {
    const before = last.get(word)
    const isSecondTry = before !== undefined && !before.isRecalled && timeStamp - before.timeStamp < NIGHT
    const answer = { word, dict, timeStamp, isRecalled, askedAs, day: isSecondTry ? before.day : toDay(new Date(timeStamp * 1000)) }
    last.set(word, answer)
    return answer
  })
}
