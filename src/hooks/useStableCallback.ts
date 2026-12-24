import { useCallback, useRef } from 'react'

/**
 * A function that stays the same and always runs the latest callback. With another `ignoreEventWhen` on every render,
 * useHotkeys binds its listener again, and a key that rendered the page on the way never gets to the new one.
 */
export function useStableCallback<Args extends unknown[], Result>(callback: (...args: Args) => Result) {
  const callbackRef = useRef(callback)
  callbackRef.current = callback
  return useCallback((...args: Args) => callbackRef.current(...args), [])
}
