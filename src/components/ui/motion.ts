import type { RefObject } from 'react'
import { useLayoutEffect, useRef } from 'react'

/** Fast at first, so that the eye finds the new state early. */
export const EASING = 'cubic-bezier(0.2, 0.8, 0.2, 1)'

export const canMove = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Fades an element in. Its own style does not change, so nothing is left behind. */
export function fadeIn(element: Element | null, from: number, duration: number) {
  return element?.animate?.({ opacity: [from, 1] }, { duration, easing: EASING })
}

/**
 * Fades an element in when `value` changes, but not when the element appears. The element stays the same one, so what is
 * in it keeps its focus and its sound.
 */
export function useFadeOnChange<T extends Element>(value: unknown): RefObject<T> {
  const ref = useRef<T>(null)
  const shownValueRef = useRef(value)
  const animationRef = useRef<Animation>()

  useLayoutEffect(() => {
    if (shownValueRef.current === value) return
    shownValueRef.current = value
    animationRef.current?.cancel()
    animationRef.current = fadeIn(ref.current, 0, 200)
  }, [value])

  return ref
}
