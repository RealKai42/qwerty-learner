import { hasStartedOnPhoneAtom } from '@/store/phoneAtom'
import { getDefaultStore } from 'jotai'
import { useSyncExternalStore } from 'react'

const MAX_SHORT_SIDE = 600
const touchScreen = window.matchMedia('(pointer: coarse)')

/** A phone that asks for the page of a computer has a window that is at least this wide. A phone that is unfolded is narrower. */
const COMPUTER_WIDTH = 980

/** Whether this is a tablet, or a phone whose screen is as large while it is unfolded. */
export const isLargeScreen = () => Math.min(window.screen.width, window.screen.height) > MAX_SHORT_SIDE

/**
 * Whether the device gets the site with keys on the screen: every phone, however it is turned or folded, and every other
 * touch screen that is too narrow for the page of a computer. Nobody can tell whether a tablet has a keyboard, so there the
 * user chooses. A phone that is unfolded in the middle of the practice stays on this site.
 */
export const isPhone = () => {
  if (!touchScreen.matches) return false
  if (window.innerWidth <= MAX_SHORT_SIDE) return true
  return isLargeScreen() ? getDefaultStore().get(hasStartedOnPhoneAtom) : window.innerWidth < COMPUTER_WIDTH
}

function subscribe(onChange: () => void) {
  window.addEventListener('resize', onChange)
  // Safari before 14 has no addEventListener here.
  touchScreen.addEventListener?.('change', onChange)
  const unsubscribe = getDefaultStore().sub(hasStartedOnPhoneAtom, onChange)
  return () => {
    unsubscribe()
    window.removeEventListener('resize', onChange)
    touchScreen.removeEventListener?.('change', onChange)
  }
}

/** Whether this is a phone, which gets a site of its own. */
export function useIsPhone(): boolean {
  return useSyncExternalStore(subscribe, isPhone)
}
