import { useState } from 'react'

/** Whether the reader asked for less motion. Styles handle their own part with the media query. */
export function useReducedMotion(): boolean {
  const [isReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  return isReduced
}
