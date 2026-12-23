import type { DonationHistory } from './rules'

/** The pictures that thank for a donation: a town on a keyboard, the shape of a word, and a cat that practices along. */
export const KEEPSAKE_DESIGNS = ['town', 'word', 'cat'] as const
export type KeepsakeDesign = (typeof KEEPSAKE_DESIGNS)[number]

/** Enough to draw the same picture again. */
export type Keepsake = {
  design: KeepsakeDesign
  /** Chooses the details inside the design, such as the time of day in the town. */
  seed: number
}

/** A random design that this person has not had yet. After all of them, only the last one is left out. */
export function pickKeepsake(supports: DonationHistory['supports'], random = Math.random): Keepsake {
  const had = supports.flatMap(({ keepsake }) => (keepsake ? [keepsake.design] : []))
  const isNewRound = had.length % KEEPSAKE_DESIGNS.length === 0
  const round = had.slice(had.length - (had.length % KEEPSAKE_DESIGNS.length))
  const taken = isNewRound ? had.slice(-1) : round
  const designs = KEEPSAKE_DESIGNS.filter((design) => !taken.includes(design))
  return { design: designs[Math.floor(random() * designs.length)], seed: Math.floor(random() * 2 ** 31) }
}

/** For donations from before the pictures: always the same one for the same donation. */
export function keepsakeOf({ at, keepsake }: DonationHistory['supports'][number]): Keepsake {
  return keepsake ?? { design: KEEPSAKE_DESIGNS[Math.floor(at / 1000) % KEEPSAKE_DESIGNS.length], seed: Math.floor(at / 1000) % 2 ** 31 }
}
