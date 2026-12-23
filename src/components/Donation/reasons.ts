import type { PracticeStats } from './rules'

/** Different ways to say why the project needs donations: a receipt of 0 yuan, the bill of the servers, and a dark window. */
export const REASONS = ['receipt', 'server', 'light'] as const
export type Reason = (typeof REASONS)[number]

/** A receipt needs something on it. */
const RECEIPT_MIN_WORDS = 100

/** A random reason, but never the same twice in a row. */
export function pickReason(last: Reason | undefined, { words }: PracticeStats, random = Math.random): Reason {
  const reasons = REASONS.filter((reason) => reason !== last && (reason !== 'receipt' || words >= RECEIPT_MIN_WORDS))
  return reasons[Math.floor(random() * reasons.length)]
}
