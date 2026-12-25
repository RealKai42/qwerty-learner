import type { ForwardedRef } from 'react'
import { useCallback, useEffect, useState } from 'react'

/** The leaving animation of a dialog takes 150 ms. A frame or two more is left for a browser that is busy. */
const WAIT = 400

/**
 * Radix keeps a closed element until its leaving animation tells that it has ended. Safari does not always tell:
 * when a dialog is closed before its first frame, the animation runs and its end never comes. The dialog then stays
 * on the page for good, and nothing can be clicked. So the end is told here when the browser has not done it.
 */
export function useLeaveWithoutAnimationEnd<T extends HTMLElement>(ref: ForwardedRef<T>) {
  const [node, setNode] = useState<T | null>(null)

  useEffect(() => {
    if (!node) return
    let timer: number | undefined
    const check = () => {
      window.clearTimeout(timer)
      if (node.dataset.state !== 'closed') return
      timer = window.setTimeout(() => {
        if (!node.isConnected || node.dataset.state !== 'closed') return
        const animationName = getComputedStyle(node).animationName
        node.dispatchEvent(new AnimationEvent('animationend', { animationName }))
      }, WAIT)
    }
    const observer = new MutationObserver(check)
    observer.observe(node, { attributes: true, attributeFilter: ['data-state'] })
    check()
    return () => {
      observer.disconnect()
      window.clearTimeout(timer)
    }
  }, [node])

  return useCallback(
    (element: T | null) => {
      setNode(element)
      if (typeof ref === 'function') ref(element)
      else if (ref) ref.current = element
    },
    [ref],
  )
}
