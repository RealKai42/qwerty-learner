import { useStableCallback } from '@/hooks/useStableCallback'
import { isKeyForControl, isKeyTaken } from '@/utils/hotkeys'
import { useLayoutEffect } from 'react'

/** Enter does what the main button of the page does, and so does Space, unless the user may still press it for the last card. */
export function useEnter(onEnter: () => void, { hasSpace = true } = {}) {
  const onKeyDown = useStableCallback((event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    // What the user writes in a field stays there.
    if (event.target instanceof Element && event.target.matches('input, textarea')) return
    if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing || isKeyTaken(event) || isKeyForControl(event)) return
    event.preventDefault()
    if (!event.repeat && (hasSpace || event.key === 'Enter')) onEnter()
  })
  useLayoutEffect(() => {
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onKeyDown])
}
