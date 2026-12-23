import { formatMonth, toDate } from './format'

const MONTHS = 12

/** The months from the first to the last day, with few enough names that they do not touch. */
export function getMonthNames(first: number, last: number, maxCount = 7): { x: number; text: string }[] {
  const start = toDate(first)
  const months: number[] = []
  for (let i = 1; ; i++) {
    const day = Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1) / 86_400_000
    if (day > last) break
    months.push(day)
  }
  const step = [1, 2, 3, 4, 6, MONTHS].find((step) => months.length / step <= maxCount) ?? Math.ceil(months.length / maxCount)
  return months.filter((_, i) => i % step === 0).map((day) => ({ x: day, text: formatMonth(day) }))
}
