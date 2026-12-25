import { toDay } from '@/utils/review/schedule'

/** The review of a year is there around New Year, and only for those who have something to look back on. */
export const REVIEW_YEAR = 2026
export const MIN_REVIEW_DAYS = 7

const FIRST_DAY = Date.UTC(REVIEW_YEAR, 11, 30) / 86_400_000
const LAST_DAY = Date.UTC(REVIEW_YEAR + 1, 0, 15) / 86_400_000

/** The first and the last day of the year, as `toDay` counts them. */
export const YEAR_START = Date.UTC(REVIEW_YEAR, 0, 1) / 86_400_000
export const YEAR_END = Date.UTC(REVIEW_YEAR, 11, 31) / 86_400_000

/** From December 30 to January 15, by the clock of the user. */
export function isReviewTime(now: Date): boolean {
  const day = toDay(now)
  return day >= FIRST_DAY && day <= LAST_DAY
}

/** The last day that the review tells about. */
export const getReviewDay = (today: number) => Math.min(today, YEAR_END)

/** The address of the review. */
export const REVIEW_PATH = `/${REVIEW_YEAR}`

type Seek = (from: number, before: number) => Promise<number | undefined>

/**
 * The days of the year with a record, or the first ones of them until there are `limit`. It jumps from day to day, because
 * some users have a hundred thousand records. `seek` finds the first time in seconds from `from` on that is before `before`.
 */
export async function findDays(seek: Seek, limit: number): Promise<Set<number>> {
  const days = new Set<number>()
  const end = new Date(REVIEW_YEAR + 1, 0, 1).getTime() / 1000
  let from = new Date(REVIEW_YEAR, 0, 1).getTime() / 1000
  while (days.size < limit) {
    const found = await seek(from, end)
    if (found === undefined) break
    const time = new Date(found * 1000)
    days.add(toDay(time))
    from = new Date(time.getFullYear(), time.getMonth(), time.getDate() + 1).getTime() / 1000
  }
  return days
}
