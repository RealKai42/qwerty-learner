import { useStableCallback } from '@/hooks/useStableCallback'
import { isKeyForControl, isKeyTaken } from '@/utils/hotkeys'
import { useLayoutEffect } from 'react'

/** Enter and Space do what the main button of the page does. */
export function useEnter(onEnter: (() => void) | undefined) {
  const onKeyDown = useStableCallback((event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing || isKeyTaken(event) || isKeyForControl(event)) return
    event.preventDefault()
    if (!event.repeat) onEnter?.()
  })
  useLayoutEffect(() => {
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onKeyDown])
}
