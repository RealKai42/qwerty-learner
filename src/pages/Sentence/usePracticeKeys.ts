import type { SentenceTyper } from './SentenceTyper'
import { getCharacter } from './keys'
import type { ReadAloud } from './useReadAloud'
import { useActionHotkey, useHoldHotkey } from '@/hooks/useActionHotkey'
import type { LanguageType } from '@/typings'
import { readHangulKey } from '@/utils/hangul'
import { isControlChosenByKeyboard, isControlFocused, isKeyTaken, leaveControl } from '@/utils/hotkeys'
import { hasLatinAccents } from '@/utils/letterKeys'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

type PracticeKeysOptions = {
  typer: SentenceTyper
  language?: LanguageType
  readAloud: ReadAloud
  onStep: (direction: 1 | -1) => void
  onEnter: () => void
  /** Whether the current sentence has something to look at while Tab is held. */
  hasHiddenWords: () => boolean
}

/** The keyboard of a page where sentences are typed. Tells whether another window has it. */
export function usePracticeKeys({ typer, language = 'en', readAloud, onStep, onEnter, hasHiddenWords }: PracticeKeysOptions) {
  const hasTypedRef = useRef(false)
  const [isAway, setIsAway] = useState(() => !document.hasFocus())

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || isKeyTaken(event)) return
    if (event.key === 'Backspace') {
      event.preventDefault()
      typer.deleteBackward(event.altKey || event.ctrlKey || event.metaKey)
      return
    }
    const hasModifier = event.ctrlKey || event.metaKey || event.altKey
    // Option+S on a Mac gives ß. Windows reports AltGr as Ctrl+Alt.
    const isAccented = hasLatinAccents(language) && event.altKey && !event.metaKey && /^[\u00c0-\u024f]$/.test(event.key)
    if (hasModifier && !isAccented) return
    if ((event.key === 'Enter' || event.key === ' ') && isControlFocused()) return
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      onStep(event.key === 'ArrowUp' ? -1 : 1)
      return
    }
    // Only the place of a Korean key counts, whatever input method is on.
    const hangul = language === 'ko' ? readHangulKey(event) : undefined
    const character = event.key === 'Enter' ? '' : (hangul ?? getCharacter(event))
    if (!character && event.key !== 'Enter') return
    event.preventDefault()
    leaveControl()
    if (character) hasTypedRef.current = true
    // A key that is held down is typed once.
    if (event.repeat) return
    readAloud.readPending()
    if (character) typer.type(character)
    else onEnter()
  }
  const onKeyDownRef = useRef(onKeyDown)
  onKeyDownRef.current = onKeyDown

  // A layout effect, so that a key counts from the moment the sentence is on show.
  useLayoutEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDownRef.current(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  // Tab shows the hidden words, also before the first key. Without any, it goes to the buttons until the user types.
  // From a button it always goes on.
  useHoldHotkey(
    'peek',
    (isHeld) => typer.setPeeking(isHeld),
    () => !isControlChosenByKeyboard() && (hasTypedRef.current || hasHiddenWords()),
  )
  useActionHotkey('pronounce', readAloud.readCurrent)
  useActionHotkey('prevWord', () => onStep(-1))
  useActionHotkey('nextWord', () => onStep(1))

  const stopRef = useRef(readAloud.stop)
  stopRef.current = readAloud.stop
  useEffect(() => {
    const onChange = () => {
      setIsAway(!document.hasFocus())
      if (!document.hasFocus()) stopRef.current()
    }
    window.addEventListener('focus', onChange)
    window.addEventListener('blur', onChange)
    return () => {
      window.removeEventListener('focus', onChange)
      window.removeEventListener('blur', onChange)
    }
  }, [])

  const comeBack = () => {
    window.focus()
    setIsAway(false)
  }
  return { isAway, comeBack, hasTypedRef }
}
