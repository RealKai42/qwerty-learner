import { useStableCallback } from './useStableCallback'
import { useLayoutEffect } from 'react'

/** What is open, the last one on top. All of it shares one entry in the history. */
const openOverlays: (() => void)[] = []
let isGoingBack = false
/** In milliseconds. The browser goes back within a few of them, also on a busy phone. */
const GO_BACK_TIME = 1000
let goBackTimer: number | undefined
/** What waits until nothing is open, and the history is back at the page. */
const waiting: (() => void)[] = []

const hasEntry = () => !!(window.history.state as { hasOverlay?: boolean } | null)?.hasOverlay

function addEntry() {
  if (openOverlays.length === 0 || isGoingBack || hasEntry()) return
  window.history.pushState({ ...window.history.state, hasOverlay: true }, '')
}

function update() {
  if (isGoingBack) return
  addEntry()
  if (openOverlays.length === 0 && hasEntry()) {
    isGoingBack = true
    window.history.back()
    goBackTimer = window.setTimeout(stayHere, GO_BACK_TIME)
  } else if (openOverlays.length === 0) waiting.splice(0).forEach((action) => action())
}

/** Safari can come back to an entry of ours with nothing before it. Then going back does nothing, and whoever waits would do so for good. */
function stayHere() {
  isGoingBack = false
  if (hasEntry()) window.history.replaceState({ ...window.history.state, hasOverlay: undefined }, '')
  update()
}

/** For what closes: another one can open at the same time, and keeps the entry. */
const updateLater = () => window.setTimeout(update)

/** For something in an overlay that closes it, and leads to a page which is to come after this one in the history. */
export function runWhenClosed(action: () => void) {
  waiting.push(action)
  updateLater()
}

window.addEventListener('popstate', () => {
  window.clearTimeout(goBackTimer)
  const wasOurs = isGoingBack
  isGoingBack = false
  if (wasOurs) addEntry()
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

  // Before the overlay is on show, and at once: a phone can be busy, and until then the button would leave the page.
  useLayoutEffect(() => {
    if (!isOpen) return
    openOverlays.push(close)
    addEntry()
    return () => {
      openOverlays.splice(openOverlays.lastIndexOf(close), 1)
      updateLater()
    }
  }, [isOpen, close])
}
