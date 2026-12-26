import { useStableCallback } from './useStableCallback'
import { useEffect } from 'react'

/** What is open, the last one on top. All of it shares one entry in the history. */
const openOverlays: (() => void)[] = []
let isGoingBack = false
/** What waits until nothing is open, and the history is back at the page. */
const waiting: (() => void)[] = []

const hasEntry = () => !!(window.history.state as { hasOverlay?: boolean } | null)?.hasOverlay

function update() {
  if (isGoingBack) return
  if (openOverlays.length > 0 && !hasEntry()) window.history.pushState({ ...window.history.state, hasOverlay: true }, '')
  else if (openOverlays.length === 0 && hasEntry()) {
    isGoingBack = true
    window.history.back()
  } else if (openOverlays.length === 0) waiting.splice(0).forEach((action) => action())
}

/** One overlay can open as another one closes. Only what comes of it counts. */
const updateLater = () => window.setTimeout(update)

/** For something in an overlay that closes it, and leads to a page which is to come after this one in the history. */
export function runWhenClosed(action: () => void) {
  waiting.push(action)
  updateLater()
}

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
