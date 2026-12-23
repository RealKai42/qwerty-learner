import { useEffect, useState, useSyncExternalStore } from 'react'

const touchScreen = window.matchMedia('(pointer: coarse)')

function subscribe(onChange: () => void) {
  // Safari before 14 has no addEventListener here.
  touchScreen.addEventListener?.('change', onChange)
  return () => touchScreen.removeEventListener?.('change', onChange)
}

/** Whether touch is the main way to use this device. */
export function useIsTouchDevice(): boolean {
  return useSyncExternalStore(subscribe, () => touchScreen.matches)
}

// Kept until the page reloads, because a keyboard can be disconnected between visits.
let hasSeenKeyboard = false

/** Browsers do not say whether a keyboard is connected, so a touch device needs one until the first key press. */
export function useNeedsKeyboard(): boolean {
  const isTouchDevice = useIsTouchDevice()
  const [hasKeyboard, setHasKeyboard] = useState(hasSeenKeyboard)

  useEffect(() => {
    if (hasKeyboard) return
    const onKeyDown = (e: KeyboardEvent) => {
      // An on-screen keyboard sends its keys to a text field.
      if ((e.target as HTMLElement | null)?.matches?.('input, textarea')) return
      hasSeenKeyboard = true
      setHasKeyboard(true)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [hasKeyboard])

  return isTouchDevice && !hasKeyboard
}
