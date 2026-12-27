import { useEffect, useRef } from 'react'

/** Two taps that are further apart, in milliseconds and in pixels, are two decisions. */
const TIME = 350
const DISTANCE = 32
const EVENTS = ['touchstart', 'pointerdown', 'mousedown', 'click'] as const

type Place = { x: number; y: number }

function getPlace(event: Event): Place | undefined {
  const point = 'changedTouches' in event ? (event as TouchEvent).changedTouches[0] : (event as MouseEvent)
  // A click that comes from a key or a script has no place.
  return point && (point.clientX || point.clientY) ? { x: point.clientX, y: point.clientY } : undefined
}

function ignoreSecondTap(first: Place & { at: number }) {
  const isOver = () => performance.now() - first.at > TIME
  if (isOver()) return
  let isDown = false
  const ignore = (event: Event): void => {
    const place = getPlace(event)
    if (!place) return
    // Someone who has tapped elsewhere since is not on the way to a second tap.
    if (Math.hypot(place.x - first.x, place.y - first.y) > DISTANCE) return stop()
    // The click of a finger that came down in time can be late, and still belongs to it.
    if (isOver() && (event.type === 'pointerdown' || !isDown)) return stop()
    event.stopImmediatePropagation()
    if (event.type === 'click') event.preventDefault()
    if (event.type === 'pointerdown') isDown = true
    if (event.type === 'click') isDown = false
  }
  const stop = (): void => EVENTS.forEach((type) => window.removeEventListener(type, ignore, true))
  EVENTS.forEach((type) => window.addEventListener(type, ignore, true))
}

/**
 * Some people tap twice. The second tap was meant for the same button, and must not reach what is in its place once a sheet
 * has started to open or to close: the page beside the sheet, which would close it again, another button of the sheet that
 * slides past, or the page below it.
 */
export function useNoSecondTap(isOpen: boolean) {
  const lastRef = useRef<Place & { at: number }>()

  useEffect(() => {
    const remember = (event: Event) => {
      const place = getPlace(event)
      if (place) lastRef.current = { ...place, at: performance.now() }
    }
    window.addEventListener('click', remember, true)
    return () => window.removeEventListener('click', remember, true)
  }, [])

  useEffect(() => {
    if (!isOpen) return
    const ignoreNext = () => lastRef.current && ignoreSecondTap(lastRef.current)
    ignoreNext()
    return () => void ignoreNext()
  }, [isOpen])
}
