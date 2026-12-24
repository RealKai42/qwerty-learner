import { currentDictInfoAtom } from '@/store'
import { usesTextArea } from '@/utils/inputMethod'
import { atom, useAtom, useAtomValue } from 'jotai'
import { useEffect, useSyncExternalStore } from 'react'

const touchScreen = window.matchMedia('(pointer: coarse)')

function subscribe(onChange: () => void) {
  // Safari before 14 has no addEventListener here.
  touchScreen.addEventListener?.('change', onChange)
  return () => touchScreen.removeEventListener?.('change', onChange)
}

/** Whether touch is the main way to use this device. */
export function useIsTouchDevice(): boolean {
  return useSyncExternalStore(subscribe, () => touchScreen.matches)
}

// Kept until the page reloads, because a keyboard can be disconnected between visits.
const hasKeyboardAtom = atom(false)
/** Set once a text area receives text. The on-screen keyboard only helps the dictionaries that use a text area. */
export const hasTypedInTextAreaAtom = atom(false)

/** Whether the letters come from a keyboard, not from the screen. */
export function useHasKeyboard(): boolean {
  const isTouchDevice = useIsTouchDevice()
  const hasKeyboard = useAtomValue(hasKeyboardAtom)
  return !isTouchDevice || hasKeyboard
}

/** Browsers do not say whether a keyboard is connected, so a touch device needs one until the first key press. */
export function useNeedsKeyboard(): boolean {
  const isTouchDevice = useIsTouchDevice()
  const [hasKeyboard, setHasKeyboard] = useAtom(hasKeyboardAtom)
  const hasTypedInTextArea = useAtomValue(hasTypedInTextAreaAtom)
  const { language } = useAtomValue(currentDictInfoAtom)

  useEffect(() => {
    if (!isTouchDevice || hasKeyboard) return
    const onKeyDown = (e: KeyboardEvent) => {
      // An on-screen keyboard sends its keys to a text field.
      if ((e.target as HTMLElement | null)?.matches?.('input, textarea')) return
      setHasKeyboard(true)
    }
    // A laptop can report its touch screen as the main pointer. A mouse says that it is used as a computer.
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') setHasKeyboard(true)
    }
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('pointermove', onPointerMove, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('pointermove', onPointerMove, true)
    }
  }, [isTouchDevice, hasKeyboard, setHasKeyboard])

  return isTouchDevice && !hasKeyboard && !(hasTypedInTextArea && usesTextArea(language))
}
