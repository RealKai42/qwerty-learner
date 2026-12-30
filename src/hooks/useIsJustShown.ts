import { useCallback, useEffect, useRef } from 'react'

/**
 * Whether the component came on show less than this many milliseconds ago. A key or tap in that time was meant for what
 * was there before. The time counts from when the component is in the page, and not from when React began with it: on a
 * slow computer, most of a second can lie in between, and nobody can choose there before that.
 */
export function useIsJustShown(time: number): () => boolean {
  const shownAtRef = useRef(Infinity)

  useEffect(() => {
    shownAtRef.current = performance.now()
  }, [])

  return useCallback(() => performance.now() - shownAtRef.current < time, [time])
}
