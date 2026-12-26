import { useEffect } from 'react'

/** Two taps that are further apart, in milliseconds and in pixels, are two decisions. */
const TIME = 350
const DISTANCE = 32
const EVENTS = ['touchstart', 'pointerdown', 'mousedown', 'click'] as const

function getPlace(event: Event): { x: number; y: number } | undefined {
  const point = 'changedTouches' in event ? (event as TouchEvent).changedTouches[0] : (event as MouseEvent)
  return point && { x: point.clientX, y: point.clientY }
}

/**
 * Some people tap twice. The second tap was meant for the same button, and must not reach what is in its place once a sheet
 * has started to close: another button of the sheet that slides past, or the page below it.
 */
export function useNoSecondTap(isOpen: boolean) {
  useEffect(() => {
    if (!isOpen) return
    let last: { x: number; y: number; at: number } | undefined
    const remember = (event: Event) => {
      const place = getPlace(event)
      if (place) last = { ...place, at: performance.now() }
    }
    window.addEventListener('click', remember, true)
    return () => {
      window.removeEventListener('click', remember, true)
      if (!last) return
      const first = last
      const rest = first.at + TIME - performance.now()
      if (rest <= 0) return
      const ignore = (event: Event): void => {
        const place = getPlace(event)
        if (!place) return
        // Someone who has tapped elsewhere since is not on the way to a second tap.
        if (Math.hypot(place.x - first.x, place.y - first.y) > DISTANCE) return stop()
        event.stopImmediatePropagation()
        if (event.type === 'click') event.preventDefault()
      }
      const stop = (): void => EVENTS.forEach((type) => window.removeEventListener(type, ignore, true))
      EVENTS.forEach((type) => window.addEventListener(type, ignore, true))
      window.setTimeout(stop, rest)
    }
  }, [isOpen])
}
