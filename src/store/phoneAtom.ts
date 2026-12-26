import atomWithSafeStorage from './atomWithSafeStorage'
import { readStoredValue } from './readStoredValue'

/** Where the thumb lands, away from the middle of a key, in keys and rows. Not known until enough words are typed. */
export const phoneThumbAtom = atomWithSafeStorage<[number, number] | null>('phoneThumb', readStoredValue('phoneThumb', null))

/** Whether the user has started the practice on this phone. Until then, the introduction comes first. */
export const hasStartedOnPhoneAtom = atomWithSafeStorage('hasStartedOnPhone', readStoredValue('hasStartedOnPhone', false))
