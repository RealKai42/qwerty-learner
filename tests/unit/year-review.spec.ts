import { toDay } from '@/utils/review/schedule'
import { YEAR_END, YEAR_START, findDays, getReviewDay, isReviewTime } from '@/utils/yearReview'
import { expect, test } from '@playwright/test'

const seconds = (...parts: [number, number, number, number?, number?, number?]) => new Date(...parts).getTime() / 1000

test('the review is there from December 30 to the end of January 15, by the clock of the user', () => {
  expect(isReviewTime(new Date(2026, 11, 29, 23, 59, 59))).toBe(false)
  expect(isReviewTime(new Date(2026, 11, 30, 0, 0, 0))).toBe(true)
  expect(isReviewTime(new Date(2027, 0, 1))).toBe(true)
  expect(isReviewTime(new Date(2027, 0, 15, 23, 59, 59))).toBe(true)
  expect(isReviewTime(new Date(2027, 0, 16, 0, 0, 0))).toBe(false)
  // Not in the years around it, whose reviews nobody has made.
  expect(isReviewTime(new Date(2026, 0, 5))).toBe(false)
  expect(isReviewTime(new Date(2027, 11, 31))).toBe(false)
})

test('the year has 365 days, and the review does not go past the last one', () => {
  expect(YEAR_END - YEAR_START + 1).toBe(365)
  expect(YEAR_START).toBe(toDay(new Date(2026, 0, 1)))
  expect(getReviewDay(toDay(new Date(2026, 11, 30)))).toBe(YEAR_END - 1)
  expect(getReviewDay(toDay(new Date(2027, 0, 9)))).toBe(YEAR_END)
})

test('finds the days with practice without reading every record', async () => {
  const times = [
    seconds(2025, 11, 31, 23, 59, 59),
    ...Array.from({ length: 5000 }, (_, index) => seconds(2026, 0, 1, 0, 0, index)),
    seconds(2026, 5, 1, 23, 59, 59),
    seconds(2026, 5, 2),
    seconds(2026, 11, 31, 23, 59, 59),
    seconds(2027, 0, 1),
  ]
  let count = 0
  const seek = async (from: number, before: number) => {
    count += 1
    return times.find((time) => time >= from && time < before)
  }
  const days = [new Date(2026, 0, 1), new Date(2026, 5, 1), new Date(2026, 5, 2), new Date(2026, 11, 31)].map(toDay)
  expect(Array.from(await findDays(seek, 7))).toEqual(days)
  expect(count).toBe(5)

  count = 0
  expect(Array.from(await findDays(seek, 2))).toEqual(days.slice(0, 2))
  expect(count).toBe(2)
  expect((await findDays(async () => undefined, 7)).size).toBe(0)
})
