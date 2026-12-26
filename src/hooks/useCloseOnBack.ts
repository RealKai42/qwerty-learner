import { useStableCallback } from './useStableCallback'
import { useEffect } from 'react'

let lastId = 0

/**
 * Lets the back button of a phone close what lies over the page, and not leave the page. Something that is open has an
 * entry of its own in the history. A link inside of it replaces that entry: `navigate(path, { replace: true })`.
 */
export function useCloseOnBack(isOpen: boolean, onClose: () => void) {
  const close = useStableCallback(onClose)

  useEffect(() => {
    if (!isOpen) return
    const overlay = ++lastId
    const isOnTop = () => (window.history.state as { overlay?: number } | null)?.overlay === overlay
    // React can run this twice at the start. The entry is only made once, and left by the one that stays.
    const timer = window.setTimeout(() => window.history.pushState({ ...window.history.state, overlay }, ''))
    const onPopState = () => {
      if (!isOnTop()) close()
    }
    window.addEventListener('popstate', onPopState)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('popstate', onPopState)
      if (isOnTop()) window.history.back()
    }
  }, [isOpen, close])
}
