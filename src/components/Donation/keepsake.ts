import type { DonationHistory, PracticeStats } from './rules'

/** The pictures that thank for a donation: a town on a keyboard, the shape of a word, and a cat that practices along. */
export const KEEPSAKE_DESIGNS = ['town', 'word', 'cat'] as const
export type KeepsakeDesign = (typeof KEEPSAKE_DESIGNS)[number]

/** Enough to draw the same picture again after more practice. */
export type Keepsake = {
  design: KeepsakeDesign
  /** Chooses the details inside the design, such as the time of day in the town. */
  seed: number
  days?: number
  words?: number
  /** Practiced words for the 'word' design. */
  picks?: string[]
}

type Supports = DonationHistory['supports']

/** A random design that this person has not had yet. After all of them, only the last one is left out. */
export function pickDesign(supports: Supports, hasWords: boolean, random = Math.random): KeepsakeDesign {
  const pool = KEEPSAKE_DESIGNS.filter((design) => design !== 'word' || hasWords)
  const had = supports.flatMap(({ keepsake }) => (keepsake && pool.includes(keepsake.design) ? [keepsake.design] : []))
  const isNewRound = had.length % pool.length === 0
  const taken = isNewRound ? had.slice(-1) : had.slice(had.length - (had.length % pool.length))
  const designs = pool.filter((design) => !taken.includes(design))
  return designs[Math.floor(random() * designs.length)]
}

export const randomSeed = () => Math.floor(Math.random() * 2 ** 31)

/** For donations from before the pictures: always the same one for the same donation. */
export function keepsakeOf({ at, keepsake }: Supports[number], stats: PracticeStats): Keepsake {
  if (keepsake) return keepsake
  const seed = Math.floor(at / 1000) % 2 ** 31
  return { design: KEEPSAKE_DESIGNS[seed % KEEPSAKE_DESIGNS.length], seed, days: stats.practiceDays, words: stats.words }
}
