import { CONFETTI_DEFAULTS } from '@/constants'
import confetti from 'canvas-confetti'
import { useEffect } from 'react'

/** How long the paper takes to fade once the result is left, in milliseconds. */
const FADE_TIME = 200

export function useConfetti(state: boolean) {
  useEffect(() => {
    if (!state) return
    // A canvas of its own, so that it can fade and go away. The paper belongs to the result, and not to the next chapter.
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    canvas.dataset.confetti = ''
    canvas.style.cssText = `position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:${
      CONFETTI_DEFAULTS.zIndex ?? 100
    };transition:opacity ${FADE_TIME}ms ease-out`
    document.body.appendChild(canvas)
    const fire = confetti.create(canvas, { resize: true })

    const leftConfettiTimer = window.setTimeout(() => {
      fire({ ...CONFETTI_DEFAULTS, particleCount: 50, angle: 60, spread: 100, origin: { x: 0 } })
    }, 250)
    const rightConfettiTimer = window.setTimeout(() => {
      fire({ ...CONFETTI_DEFAULTS, particleCount: 50, angle: 120, spread: 100, origin: { x: 1 } })
    }, 400)

    return () => {
      window.clearTimeout(leftConfettiTimer)
      window.clearTimeout(rightConfettiTimer)
      canvas.style.opacity = '0'
      window.setTimeout(() => {
        fire.reset()
        canvas.remove()
      }, FADE_TIME)
    }
  }, [state])
}
