import atomForConfig from './atomForConfig'
import atomWithSafeStorage from './atomWithSafeStorage'
import { readStoredValue } from './readStoredValue'
import { atom } from 'jotai'

export const NEW_WORD_COUNTS = [5, 10, 20, 30, 50] as const
export type NewWordCount = (typeof NEW_WORD_COUNTS)[number]
/** `know`: the user wants to know the word when they see it. `spell`: they also want to write it. */
export type MemorizeGoal = 'know' | 'spell'
/** Where new words come from: the dictionary of the practice, or the word book. */
export type MemorizeSource = 'dict' | 'wordBook'

export type MemorizeConfig = {
  newPerDay: NewWordCount
  goal: MemorizeGoal
  source: MemorizeSource
  /** Whether the user has started from the page of the cards. Until then, the review of today has only words from the practice. */
  hasStarted: boolean
}

const DEFAULTS: MemorizeConfig = { newPerDay: 10, goal: 'spell', source: 'dict', hasStarted: false }

const storedConfigAtom = atomForConfig<MemorizeConfig>('memorizeConfig', DEFAULTS)
/** For the backup, which knows every setting by its name in the storage. */
export { storedConfigAtom as storedMemorizeConfigAtom }

/** It can come from a backup, so every value is checked. */
const toConfig = (stored: Partial<MemorizeConfig>): MemorizeConfig => ({
  newPerDay: NEW_WORD_COUNTS.find((count) => count === stored.newPerDay) ?? DEFAULTS.newPerDay,
  goal: stored.goal === 'know' ? 'know' : 'spell',
  source: stored.source === 'wordBook' ? 'wordBook' : 'dict',
  hasStarted: stored.hasStarted === true,
})

export const memorizeConfigAtom = atom(
  (get) => toConfig(get(storedConfigAtom)),
  (_get, set, update: Partial<MemorizeConfig>) => set(storedConfigAtom, (old) => ({ ...toConfig(old), ...update })),
)

const SEEN_KEY = 'hasSeenMemorize'
/** Whether the page was opened once. Until then, its link has a dot. */
export const hasSeenMemorizeAtom = atomWithSafeStorage(SEEN_KEY, readStoredValue(SEEN_KEY, false))
