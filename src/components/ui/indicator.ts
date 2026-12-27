import type { RefObject } from 'react'
import { useLayoutEffect, useRef, useState } from 'react'

type Place = { left: number; top: number; width: number; height: number }

/**
 * Follows the chosen one of a few options, for a mark that slides from the last choice to the new one. Give the options
 * `data-state`, as Radix does, and put the mark in the same container, which has to be `relative`.
 */
export function useIndicator<T extends HTMLElement>(choice: unknown): [RefObject<T>, React.CSSProperties] {
  const ref = useRef<T>(null)
  const [place, setPlace] = useState<Place>()
  // The mark is in its place when the options appear, and slides from then on.
  const [canSlide, setCanSlide] = useState(false)

  useLayoutEffect(() => {
    const container = ref.current
    if (!container) return
    const measure = () => {
      const chosen = container.querySelector<HTMLElement>('[data-state="checked"], [data-state="active"], [data-state="on"]')
      setPlace(
        chosen ? { left: chosen.offsetLeft, top: chosen.offsetTop, width: chosen.offsetWidth, height: chosen.offsetHeight } : undefined,
      )
    }
    measure()
    // The names can change with the language, and the window can be hidden at first.
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    const frame = requestAnimationFrame(() => setCanSlide(true))
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [choice])

  return [
    ref,
    {
      ...place,
      visibility: place ? 'visible' : 'hidden',
      transitionProperty: canSlide ? 'left, top, width, height' : 'none',
      transitionDuration: '200ms',
      transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    },
  ]
}
