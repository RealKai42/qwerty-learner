import { useSyncExternalStore } from 'react'

const lowLandscape = window.matchMedia('(orientation: landscape) and (max-height: 480px)')
const subscribe = (onChange: () => void) => {
  lowLandscape.addEventListener?.('change', onChange)
  return () => lowLandscape.removeEventListener?.('change', onChange)
}

/** Whether the phone lies on its side, and is too low for the keys. */
export const useIsTurned = () => useSyncExternalStore(subscribe, () => lowLandscape.matches)
