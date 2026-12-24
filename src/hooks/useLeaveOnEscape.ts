import { isDialogOpen } from '@/utils/hotkeys'
import { useLayoutEffect, useRef } from 'react'

/** Esc closes the menu or dialog on top first, and leaves the page after that. */
export function useLeaveOnEscape(onLeave: () => void) {
  const onLeaveRef = useRef(onLeave)
  onLeaveRef.current = onLeave

  // A layout effect, so that the key counts from the moment the page is on show.
  useLayoutEffect(() => {
    let wasDialogOpen = false
    // A dialog can be gone before the key gets to the page, so the page looks for it first.
    const onCapture = (event: KeyboardEvent) => {
      if (event.key === 'Escape') wasDialogOpen = isDialogOpen()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      // The key also ends a composition of an input method.
      if (event.key !== 'Escape' || event.isComposing || event.keyCode === 229) return
      if (!event.defaultPrevented && !wasDialogOpen && !event.repeat) onLeaveRef.current()
    }
    window.addEventListener('keydown', onCapture, true)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onCapture, true)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])
}
