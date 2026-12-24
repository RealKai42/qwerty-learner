import { useSyncExternalStore } from 'react'

let failedWordCount = 0
const listeners = new Set<() => void>()

/** Call this for each practiced word that the database did not take. */
export function countFailedWord() {
  failedWordCount += 1
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** How many practiced words were not saved since the page was opened. */
export function useFailedWordCount(): number {
  return useSyncExternalStore(subscribe, () => failedWordCount)
}
