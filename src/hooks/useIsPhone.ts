import { useSyncExternalStore } from 'react'

const MAX_SHORT_SIDE = 600
const touchScreen = window.matchMedia('(pointer: coarse)')

/**
 * The shorter side of the screen, so that turning the phone does not change the page. The window must be as small: a phone
 * that asks for the page of a computer gets that one. The window alone would not do, because the keyboard of a tablet makes
 * it low.
 */
export const isPhone = () =>
  touchScreen.matches &&
  Math.min(window.screen.width, window.screen.height) <= MAX_SHORT_SIDE &&
  Math.min(window.innerWidth, window.innerHeight) <= MAX_SHORT_SIDE

function subscribe(onChange: () => void) {
  window.addEventListener('resize', onChange)
  // Safari before 14 has no addEventListener here.
  touchScreen.addEventListener?.('change', onChange)
  return () => {
    window.removeEventListener('resize', onChange)
    touchScreen.removeEventListener?.('change', onChange)
  }
}

/** Whether this is a phone, which gets a site of its own. */
export function useIsPhone(): boolean {
  return useSyncExternalStore(subscribe, isPhone)
}
