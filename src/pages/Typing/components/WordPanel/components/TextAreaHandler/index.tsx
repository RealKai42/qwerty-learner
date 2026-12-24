import type { WordUpdateAction } from '../InputHandler'
import { hasTypedInTextAreaAtom, useHasKeyboard } from '@/hooks/useNeedsKeyboard'
import { TypingContext } from '@/pages/Typing/store'
import { currentDictInfoAtom } from '@/store'
import { isImeText } from '@/utils'
import { canReadKeys } from '@/utils/inputMethod'
import { useAtomValue, useSetAtom } from 'jotai'
import type { FormEvent, KeyboardEvent } from 'react'
import { useCallback, useContext, useEffect, useRef } from 'react'

export default function TextAreaHandler({
  updateInput,
  onImeStart,
}: {
  updateInput: (updateObj: WordUpdateAction) => void
  onImeStart: () => void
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

  const onInput = (e: FormEvent<HTMLTextAreaElement>) => {
    const nativeEvent = e.nativeEvent as InputEvent
    // The first text of an input method is the key itself. An accent key also composes, but not from a letter.
    if (nativeEvent.isComposing && canLeaveIme && nativeEvent.data) {
      const text = nativeEvent.data.normalize('NFKC')
      if (/^[a-z]$/i.test(text) || isImeText(nativeEvent.data)) {
        updateInput({ type: 'add', value: /^[a-z]$/i.test(text) ? text : nativeEvent.data, event: e })
        onImeStart()
        return
      }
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
    // The textarea is always empty, so Backspace fires no input event.
    if (e.key === 'Backspace' && !e.nativeEvent.isComposing && !e.altKey && !e.ctrlKey && !e.metaKey) {
      // Some browsers go back a page when there is nothing to delete. An IME (229) keeps its own use of the key.
      if (e.keyCode !== 229) e.preventDefault()
      updateInput({ type: 'delete', length: 1 })
    }
  }

  const onBlur = useCallback(() => {
    if (!textareaRef.current) return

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
