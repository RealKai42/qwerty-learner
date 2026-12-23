import type { WordUpdateAction } from '../InputHandler'
import { hasTypedInTextAreaAtom } from '@/hooks/useNeedsKeyboard'
import { TypingContext } from '@/pages/Typing/store'
import { useSetAtom } from 'jotai'
import type { FormEvent, KeyboardEvent } from 'react'
import { useCallback, useContext, useEffect, useRef } from 'react'

export default function TextAreaHandler({ updateInput }: { updateInput: (updateObj: WordUpdateAction) => void }) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const setHasTypedInTextArea = useSetAtom(hasTypedInTextAreaAtom)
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
