import { canMove } from '../ui/motion'
import { useStableCallback } from '@/hooks/useStableCallback'
import type { RefCallback } from 'react'
import { useCallback, useRef } from 'react'

/** A finger does not go straight. Below this, in pixels, nobody knows yet what it is up to. */
const MIN_MOVE = 8
/** Let go further down than this, the sheet closes. */
const MAX_PULL = 96
/** A flick closes it as well, in pixels for each millisecond. */
const FLICK_SPEED = 0.5
const CLOSE_TIME = 180

/** Whether something between the finger and the sheet can still scroll up, or takes the finger for itself. */
function isTaken(target: EventTarget | null, sheet: HTMLElement) {
  for (let element = target as HTMLElement | null; element && element !== sheet; element = element.parentElement) {
    if (element.scrollTop > 0 || element.matches('.slider, input, textarea')) return true
  }
  return false
}

/** A sheet follows the finger down, and closes, as every sheet of a phone does. Put the result on the sheet as its `ref`. */
export function useSwipeDown(onClose: () => void): RefCallback<HTMLElement> {
  const close = useStableCallback(onClose)
  const stopRef = useRef<() => void>()

  return useCallback(
    (sheet) => {
      stopRef.current?.()
      stopRef.current = undefined
      if (!sheet) return
      let start: { x: number; y: number } | undefined
      let isPulling = false
      let last = { y: 0, time: 0, speed: 0 }

      const moveTo = (transform: string) => {
        sheet.style.transition = `transform ${CLOSE_TIME}ms cubic-bezier(0.2, 0.8, 0.2, 1)`
        sheet.style.transform = transform
      }
      const onStart = (event: TouchEvent) => {
        // A second finger ends the pull, and the sheet does not stay halfway.
        if (isPulling) moveTo('')
        isPulling = false
        const { clientX: x, clientY: y } = event.touches[0]
        start = event.touches.length === 1 && !isTaken(event.target, sheet) ? { x, y } : undefined
        last = { y, time: event.timeStamp, speed: 0 }
      }
      const onMove = (event: TouchEvent) => {
        if (!start) return
        const { clientX, clientY } = event.touches[0]
        const down = clientY - start.y
        if (!isPulling) {
          if (Math.max(Math.abs(down), Math.abs(clientX - start.x)) < MIN_MOVE) return
          if (down <= Math.abs(clientX - start.x) || !event.cancelable) {
            start = undefined
            return
          }
          isPulling = true
          start.y = clientY
        }
        event.preventDefault()
        const time = Math.max(1, event.timeStamp - last.time)
        last = { y: clientY, time: event.timeStamp, speed: (clientY - last.y) / time }
        sheet.style.transition = 'none'
        sheet.style.transform = `translateY(${Math.max(0, clientY - start.y)}px)`
      }
      const onEnd = (event: TouchEvent) => {
        if (!start || !isPulling) return
        const pull = last.y - start.y
        const isFlick = last.speed > FLICK_SPEED && event.timeStamp - last.time < 60
        const isClosing = event.type === 'touchend' && (pull > MAX_PULL || (pull > 0 && isFlick))
        start = undefined
        isPulling = false
        if (isClosing && !canMove()) return close()
        moveTo(isClosing ? `translateY(${window.innerHeight - sheet.getBoundingClientRect().top + pull}px)` : '')
        // It fades on its way down, and the next tap is for the page already.
        if (isClosing) close()
      }

      // React listens passively, and could not keep the page from scrolling along.
      sheet.addEventListener('touchstart', onStart, { passive: true })
      sheet.addEventListener('touchmove', onMove, { passive: false })
      sheet.addEventListener('touchend', onEnd)
      sheet.addEventListener('touchcancel', onEnd)
      stopRef.current = () => {
        sheet.removeEventListener('touchstart', onStart)
        sheet.removeEventListener('touchmove', onMove)
        sheet.removeEventListener('touchend', onEnd)
        sheet.removeEventListener('touchcancel', onEnd)
      }
    },
    [close],
  )
}
