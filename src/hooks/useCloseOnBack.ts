import { useStableCallback } from './useStableCallback'
import { useEffect } from 'react'

/** What is open, the last one on top. All of it shares one entry in the history. */
const openOverlays: (() => void)[] = []
let isGoingBack = false

const hasEntry = () => !!(window.history.state as { hasOverlay?: boolean } | null)?.hasOverlay

function update() {
  if (isGoingBack) return
  if (openOverlays.length > 0 && !hasEntry()) window.history.pushState({ ...window.history.state, hasOverlay: true }, '')
  else if (openOverlays.length === 0 && hasEntry()) {
    isGoingBack = true
    window.history.back()
  }
}

/** One overlay can open as another one closes. Only what comes of it counts. */
const updateLater = () => window.setTimeout(update)

window.addEventListener('popstate', () => {
  const wasOurs = isGoingBack
  isGoingBack = false
  if (!wasOurs && !hasEntry()) openOverlays[openOverlays.length - 1]?.()
  updateLater()
})
// After a refresh, nothing is open any more.
updateLater()

/**
 * Lets the back button of a phone close what lies over the page, and not leave the page. A link inside of it takes the
 * place of its entry in the history: `navigate(path, { replace: true })`.
 */
export function useCloseOnBack(isOpen: boolean, onClose: () => void) {
  const close = useStableCallback(onClose)

  useEffect(() => {
    if (!isOpen) return
    openOverlays.push(close)
    updateLater()
    return () => {
      openOverlays.splice(openOverlays.lastIndexOf(close), 1)
      updateLater()
    }
  }, [isOpen, close])
}
