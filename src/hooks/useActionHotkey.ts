import { useStableCallback } from './useStableCallback'
import { hotkeyConfigAtom } from '@/store'
import type { HotkeyAction } from '@/utils/hotkeys'
import { isDialogOpen } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { useEffect, useRef } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

/** Run the callback when the user presses the hotkey of the action. A dialog has its own hotkeys only with `isInDialog`. */
export function useActionHotkey(
  action: HotkeyAction,
  callback: (event: KeyboardEvent) => void,
  isIgnored?: (event: KeyboardEvent) => boolean,
  isInDialog = false,
) {
  const hotkey = useAtomValue(hotkeyConfigAtom)[action]
  const ignoreEventWhen = useStableCallback((event: KeyboardEvent) => (!isInDialog && isDialogOpen()) || !!isIgnored?.(event))
  useHotkeys(
    hotkey,
    callback,
    {
      enabled: hotkey !== '',
      enableOnFormTags: true,
      preventDefault: true,
      ignoreEventWhen,
    },
    [callback],
  )
}

/**
 * Report true while the hotkey is held, and false once any of its keys is released. Tab goes to the next control of
 * the page unless `needsTab` returns true.
 */
export function useHoldHotkey(action: HotkeyAction, onChange: (isHeld: boolean) => void, needsTab: () => boolean) {
  const isHeldRef = useRef(false)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useActionHotkey(
    action,
    () => {
      isHeldRef.current = true
      onChangeRef.current(true)
    },
    (event) => event.key === 'Tab' && !needsTab(),
  )

  useEffect(() => {
    const release = () => {
      if (!isHeldRef.current) return
      isHeldRef.current = false
      onChangeRef.current(false)
    }
    window.addEventListener('keyup', release)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', release)
    }
  }, [])
}
