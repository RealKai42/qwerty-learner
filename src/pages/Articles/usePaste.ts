import { useStableCallback } from '@/hooks/useStableCallback'
import { isDialogOpen } from '@/utils/hotkeys'
import { useEffect, useLayoutEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/** For a link to the articles that asks for a text. A refresh, or the way back, does not ask again. */
export const PASTE_STATE = { isPasting: true }
export function useIsPasteAsked() {
  const { state } = useLocation()
  const [isAsked] = useState(() => !!(state as { isPasting?: boolean } | null)?.isPasting)
  const navigate = useNavigate()
  useEffect(() => {
    if (isAsked) navigate('.', { replace: true, state: null })
    // Once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return isAsked
}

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
