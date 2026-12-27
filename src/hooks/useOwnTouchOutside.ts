import type { RefObject } from 'react'
import { useEffect, useRef } from 'react'

type OutsideEvent = { preventDefault: () => void }

/**
 * For `onPointerDownOutside` of a dialog. Radix still hears a touch beside a dialog that is fading out, and closes the dialog
 * once the click comes. When that click opens the dialog again, it would be gone at once. So a touch only counts when the
 * dialog was open as it began. `markerRef` is anything inside of the dialog.
 */
export function useOwnTouchOutside(markerRef: RefObject<Element>) {
  const wasLeavingRef = useRef(false)

  useEffect(() => {
    const onPointerDown = () => {
      wasLeavingRef.current = markerRef.current?.closest<HTMLElement>('[role="dialog"]')?.dataset.state === 'closed'
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    return () => window.removeEventListener('pointerdown', onPointerDown, true)
  }, [markerRef])

  return (event: OutsideEvent) => {
    if (wasLeavingRef.current) event.preventDefault()
  }
}
