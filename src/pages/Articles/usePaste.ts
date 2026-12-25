import { useStableCallback } from '@/hooks/useStableCallback'
import { isDialogOpen } from '@/utils/hotkeys'
import { useLayoutEffect } from 'react'

/** Takes a text that is pasted anywhere on the page, but not into a field. */
export function usePaste(onPaste: (text: string) => void) {
  const onPasteRef = useStableCallback(onPaste)
  // A layout effect, so that a paste counts from the moment the page is on show.
  useLayoutEffect(() => {
    const listener = (event: ClipboardEvent) => {
      if ((event.target as Element | null)?.matches?.('input, textarea') || isDialogOpen()) return
      const text = event.clipboardData?.getData('text/plain') ?? ''
      if (!text.trim()) return
      event.preventDefault()
      onPasteRef(text)
    }
    document.addEventListener('paste', listener)
    return () => document.removeEventListener('paste', listener)
  }, [onPasteRef])
}
