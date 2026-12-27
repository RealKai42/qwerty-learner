import type { PracticeStats } from './rules'

/** The town in the dialog only grows with practice. The pictures are the ones that change every time. */
export const toTown = ({ practiceDays, words }: PracticeStats) => ({ days: practiceDays, words, theme: 0, seed: 'you' })
