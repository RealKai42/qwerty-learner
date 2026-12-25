import type { SentenceResult } from './session'

export type LineScore = Omit<SentenceResult, 'slowWords'>

export type Totals = { count: number; cleanCount: number; keyCount: number; seconds: number; wpm: number; accuracy: number }

export function getTotals({ results }: { results: Record<string, LineScore | undefined> }): Totals {
  const typed = Object.values(results).flatMap((result) => result ?? [])
  const sum = (getValue: (result: (typeof typed)[number]) => number) => typed.reduce((total, result) => total + getValue(result), 0)
  const correctCount = sum((result) => result.correctCount)
  const keyCount = correctCount + sum((result) => result.wrongCount)
  const time = sum((result) => result.time)
  return {
    count: typed.length,
    cleanCount: typed.filter(({ mistakes }) => mistakes.length === 0).length,
    keyCount,
    seconds: Math.floor(time / 1000),
    // Five letters are a word, spaces included, as everywhere.
    wpm: time > 1000 ? Math.round(correctCount / 5 / (time / 60_000)) : 0,
    accuracy: keyCount > 0 ? Math.floor((correctCount / keyCount) * 100) : 100,
  }
}
