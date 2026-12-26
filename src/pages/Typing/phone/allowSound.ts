import { useSyncExternalStore } from 'react'

/** Phones allow sound once a finger is up again after its first touch, not while it is down. */
let isAllowed = false
const listeners = new Set<() => void>()

export function allowSound() {
  if (isAllowed) return
  isAllowed = true
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useCanPlaySound = () => useSyncExternalStore(subscribe, () => isAllowed)

/** The words are read next to the music of the user, not instead of it. The mute switch of an iPhone holds for them then. */
export function mixWithMusic() {
  const { audioSession } = navigator as Navigator & { audioSession?: { type: string } }
  if (!audioSession) return
  try {
    audioSession.type = 'ambient'
  } catch {
    // An older phone decides on its own.
  }
}
