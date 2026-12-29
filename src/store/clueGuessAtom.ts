import atomWithSafeStorage, { createSafeJSONStorage } from './atomWithSafeStorage'
import { readStoredValue } from './readStoredValue'
import type { Tier, WordResult } from '@/utils/clueGuess/game'
import { TIERS } from '@/utils/clueGuess/game'
import type { Rounds } from '@/utils/clueGuess/rounds'
import { findNewRounds, parseRounds } from '@/utils/clueGuess/rounds'
import { atom } from 'jotai'

const TIER_KEY = 'clueGuessTier'
const storedTierAtom = atomWithSafeStorage<Tier>(TIER_KEY, readStoredValue<Tier>(TIER_KEY, 'standard'))

/** How much help the user wants. It holds for all rounds. */
export const clueGuessTierAtom = atom(
  (get): Tier => TIERS.find((tier) => tier === get(storedTierAtom)) ?? 'standard',
  (_get, set, tier: Tier) => set(storedTierAtom, tier),
)

const ROUNDS_KEY = 'clueGuessRounds'
const storage = createSafeJSONStorage<unknown>()
/** The results as they are saved now. An atom that no page shows does not hear what another tab has saved. */
export const readRounds = () => parseRounds(storage.getItem(ROUNDS_KEY, {}))
/** How many words were guessed in this browser. */
export const countGuesses = () => Object.values(readRounds()).flat().length
const storedRoundsAtom = atomWithSafeStorage<unknown>(ROUNDS_KEY, readStoredValue<unknown>(ROUNDS_KEY, {}))

/**
 * The results of the guessing. They are small, and not in a database: a new version of one could not be opened by the
 * version of the site before it.
 */
export const clueGuessRoundsAtom = atom((get) => parseRounds(get(storedRoundsAtom)))

/** Saves one word of a round. The same word in another tab comes only once. */
export const addClueResultAtom = atom(null, (_get, set, key: string, result: WordResult) => {
  const rounds = readRounds()
  const results = rounds[key] ?? []
  if (results.some(({ word }) => word === result.word)) return
  set(storedRoundsAtom, { ...rounds, [key]: [...results, result] })
})

/** Adds the rounds of a backup, and returns the way back. */
export const mergeClueRoundsAtom = atom(null, (_get, set, other: Rounds) => {
  const before = readRounds()
  const added = findNewRounds(before, other)
  const keys = Object.keys(added)
  if (keys.length === 0) return undefined
  set(storedRoundsAtom, { ...before, ...added })
  return () => {
    const now = readRounds()
    for (const key of keys) {
      // Whatever was played after the merge stays.
      if (JSON.stringify(now[key]) !== JSON.stringify(added[key])) continue
      if (before[key]) now[key] = before[key]
      else delete now[key]
    }
    set(storedRoundsAtom, now)
  }
})

const SEEN_KEY = 'hasSeenDailyWords'
/** Whether the page was opened once. Until then, its link has a dot. */
export const hasSeenDailyWordsAtom = atomWithSafeStorage(SEEN_KEY, readStoredValue(SEEN_KEY, false))
