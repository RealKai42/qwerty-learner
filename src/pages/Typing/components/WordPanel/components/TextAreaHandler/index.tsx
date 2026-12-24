import type { WordUpdateAction } from '../InputHandler'
import { hasTypedInTextAreaAtom, useHasKeyboard } from '@/hooks/useNeedsKeyboard'
import { getCharacter } from '@/pages/Sentence/keys'
import { TypingContext } from '@/pages/Typing/store'
import { currentDictInfoAtom } from '@/store'
import { isImeText } from '@/utils'
import { canReadKeys } from '@/utils/inputMethod'
import { useAtomValue, useSetAtom } from 'jotai'
import type { FormEvent, KeyboardEvent } from 'react'
import { useCallback, useContext, useEffect, useRef } from 'react'

/** In milliseconds, about the time between two keys. */
const LEAVE_DELAY = 100

export default function TextAreaHandler({
  updateInput,
  onImeStart,
}: {
  updateInput: (updateObj: WordUpdateAction) => void
  /** Safari tells the text of a key before its key press. The count is of the key presses still to come. */
  onImeStart: (readKeys: number) => void
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const setHasTypedInTextArea = useSetAtom(hasTypedInTextAreaAtom)
  const { language } = useAtomValue(currentDictInfoAtom)
  // An on-screen keyboard composes too, and it needs the text area.
  const canLeaveIme = useHasKeyboard() && canReadKeys(language)
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state } = useContext(TypingContext)!

  useEffect(() => {
    if (!textareaRef.current) return

    if (state.isTyping) {
      textareaRef.current.focus()
    } else {
      textareaRef.current.blur()
    }
  }, [state.isTyping])

  const composedRef = useRef({ data: '', letters: 0 })
  const readKeysRef = useRef(0)
  const isLeavingImeRef = useRef(false)
  const leaveTimerRef = useRef(0)
  useEffect(() => () => window.clearTimeout(leaveTimerRef.current), [])

  /** An input method shows the keys pressed so far, such as "ma p". The last one is new. */
  const readComposition = (data: string, event: FormEvent<HTMLTextAreaElement>) => {
    // Some browsers tell the same text twice.
    if (data === composedRef.current.data) return
    const key = data.slice(-1).normalize('NFKC')
    const letters = data.normalize('NFKC').replace(/[^a-z]/gi, '').length
    const isNewLetter = /[a-z]/i.test(key) && letters > composedRef.current.letters
    composedRef.current = { data, letters }
    // An accent key also composes, but not from a letter. It keeps the text area.
    if (!isNewLetter && !isImeText(data)) return

    if (isNewLetter || isImeText(data.slice(-1))) {
      readKeysRef.current += 1
      updateInput({ type: 'add', value: isNewLetter ? key : data.slice(-1), event })
    }
    if (leaveTimerRef.current) return
    // The next key can already be on its way to the input method. After that, the field loses focus before it goes away,
    // or Safari keeps the letters for the next text field.
    leaveTimerRef.current = window.setTimeout(() => {
      isLeavingImeRef.current = true
      textareaRef.current?.blur()
      onImeStart(Math.max(0, readKeysRef.current))
    }, LEAVE_DELAY)
  }

  const onInput = (e: FormEvent<HTMLTextAreaElement>) => {
    const nativeEvent = e.nativeEvent as InputEvent
    if (isLeavingImeRef.current) return
    if (nativeEvent.isComposing && canLeaveIme && nativeEvent.data) {
      readComposition(nativeEvent.data, e)
      return
    }
    if (!nativeEvent.isComposing && nativeEvent.data !== null) {
      setHasTypedInTextArea(true)
      updateInput({ type: 'add', value: nativeEvent.data, event: e })

      if (textareaRef.current) {
        textareaRef.current.value = ''
      }
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.keyCode === 229 || e.key === 'Process') && getCharacter(e.nativeEvent)) readKeysRef.current -= 1
    // The textarea is always empty, so Backspace fires no input event.
    if (e.key === 'Backspace' && !e.nativeEvent.isComposing && !e.altKey && !e.ctrlKey && !e.metaKey) {
      // Some browsers go back a page when there is nothing to delete. An IME (229) keeps its own use of the key.
      if (e.keyCode !== 229) e.preventDefault()
      updateInput({ type: 'delete', length: 1 })
    }
  }

  const onBlur = useCallback(() => {
    if (!textareaRef.current || isLeavingImeRef.current) return

    if (state.isTyping) {
      textareaRef.current.focus()
    }
  }, [state.isTyping])

  return (
    <textarea
      className="absolute left-0 top-0 m-0 h-0 w-0 appearance-none overflow-hidden border-0 p-0 focus:outline-none"
      ref={textareaRef}
      autoFocus
      spellCheck="false"
      onInput={onInput}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
    ></textarea>
  )
}
