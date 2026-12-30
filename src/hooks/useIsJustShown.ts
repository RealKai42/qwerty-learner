import { useCallback, useLayoutEffect, useRef } from 'react'

/**
 * Whether the component came on show less than this many milliseconds ago. A key or tap in that time was meant for what
 * was there before. The time counts from the first frame that shows it: a slow computer needs most of a second to draw
 * the results, and nobody can choose there before that.
 */
export function useIsJustShown(time: number): () => boolean {
  const shownAtRef = useRef(Infinity)

  useLayoutEffect(() => {
    // The first callback still runs before the frame is painted, and the second one after it.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => (shownAtRef.current = performance.now()))
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  return useCallback(() => performance.now() - shownAtRef.current < time, [time])
}
