import atomWithSafeStorage from './atomWithSafeStorage'
import { readStoredValue } from './readStoredValue'
import { safeStorage } from '@/utils/safeStorage'

/**
 * The buttons of the introduction lead here with ?start, so that a phone does not get the introduction again. The address says it, because
 * the introduction may have no script or storage yet. A tablet chooses its keyboard in the practice.
 */
function takeStart() {
  const url = new URL(window.location.href)
  if (!url.searchParams.has('start')) return
  url.searchParams.delete('start')
  window.history.replaceState(window.history.state, '', url)
  const isTablet = Math.min(window.screen.width, window.screen.height) > 600 && window.innerWidth > 600
  if (window.matchMedia('(pointer: coarse)').matches && !isTablet) safeStorage.setItem('hasStartedOnPhone', 'true')
}
takeStart()

/** Where the thumb lands, away from the middle of a key, in keys and rows. Not known until enough words are typed. */
export const phoneThumbAtom = atomWithSafeStorage<[number, number] | null>('phoneThumb', readStoredValue('phoneThumb', null))

/** Whether a wide keyboard has one half for each thumb, as the one of the system can have. */
export const isKeyboardSplitAtom = atomWithSafeStorage('isKeyboardSplit', readStoredValue('isKeyboardSplit', false))

/** Whether the user has started the practice on this phone. Until then, the introduction comes first. */
export const hasStartedOnPhoneAtom = atomWithSafeStorage('hasStartedOnPhone', readStoredValue('hasStartedOnPhone', false))

/** Whether the user has found out how to look up a word that is typed from memory. */
export const hasPeekedOnPhoneAtom = atomWithSafeStorage('hasPeekedOnPhone', readStoredValue('hasPeekedOnPhone', false))
