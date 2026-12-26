import atomWithSafeStorage from './atomWithSafeStorage'
import { readStoredValue } from './readStoredValue'

/** Where the thumb lands, away from the middle of a key, in keys and rows. Not known until enough words are typed. */
export const phoneThumbAtom = atomWithSafeStorage<[number, number] | null>('phoneThumb', readStoredValue('phoneThumb', null))

/** Whether a wide keyboard has one half for each thumb, as the one of the system can have. */
export const isKeyboardSplitAtom = atomWithSafeStorage('isKeyboardSplit', readStoredValue('isKeyboardSplit', false))

/** Whether the user has started the practice on this phone. Until then, the introduction comes first. */
export const hasStartedOnPhoneAtom = atomWithSafeStorage('hasStartedOnPhone', readStoredValue('hasStartedOnPhone', false))

/** Whether the user has found out how to look up a word that is typed from memory. */
export const hasPeekedOnPhoneAtom = atomWithSafeStorage('hasPeekedOnPhone', readStoredValue('hasPeekedOnPhone', false))
