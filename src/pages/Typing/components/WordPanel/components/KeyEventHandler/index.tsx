import type { WordUpdateAction } from '../InputHandler'
import { getCharacter } from '@/pages/Sentence/keys'
import { TypingContext } from '@/pages/Typing/store'
import { currentDictInfoAtom } from '@/store'
import { isImeText, isLegal } from '@/utils'
import { canReadKeys } from '@/utils/inputMethod'
import { useAtomValue } from 'jotai'
import { useContext, useLayoutEffect, useRef } from 'react'

export default function KeyEventHandler({
  updateInput,
  onImeText,
}: {
  updateInput: (updateObj: WordUpdateAction) => void
  onImeText?: () => void
}) {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state } = useContext(TypingContext)!

  const { language } = useAtomValue(currentDictInfoAtom)
  const isLatin = canReadKeys(language)

  // The listeners stay in place while the word changes, and always call the latest handlers.
  const handlersRef = useRef({ updateInput, onImeText })
  useLayoutEffect(() => {
    handlersRef.current = { updateInput, onImeText }
  })

  useLayoutEffect(() => {
    if (!state.isTyping) return

    const onKeydown = (e: KeyboardEvent) => {
      if (e.key === 'Backspace' && !e.isComposing && !e.altKey && !e.ctrlKey && !e.metaKey) {
        // Some browsers go back a page on this key. An IME (229) and a text field keep their own use of it.
        const isInField = e.target instanceof HTMLElement && e.target.matches('input, textarea, [contenteditable]')
        if (e.keyCode !== 229 && !isInField) e.preventDefault()
        handlersRef.current.updateInput({ type: 'delete', length: 1 })
        return
      }

      // Composition and auto-repeat are not committed letters.
      if (e.isComposing || e.repeat) return
      const isTaken = e.keyCode === 229 || e.key === 'Process'
      // The input method took this key for the text area just before it went away. It types nothing now.
      if (isTaken && (!isLatin || e.key === 'Dead' || (e.target instanceof HTMLElement && e.target.matches('input, textarea')))) return

      const char = isTaken ? getCharacter(e) : e.key

      if (isLegal(char) && !e.altKey && !e.ctrlKey && !e.metaKey) {
        // Firefox uses these unmodified keys for find-as-you-type.
        if (char === "'" || char === '/') e.preventDefault()
        handlersRef.current.updateInput({ type: 'add', value: char, event: e })
      }
    }

    // A committed IME string often never arrives as a keydown.
    const onCompositionEnd = (event: CompositionEvent) => {
      if (isImeText(event.data)) handlersRef.current.onImeText?.()
    }

    window.addEventListener('keydown', onKeydown)
    window.addEventListener('compositionend', onCompositionEnd)
    return () => {
      window.removeEventListener('keydown', onKeydown)
      window.removeEventListener('compositionend', onCompositionEnd)
    }
  }, [state.isTyping, isLatin])

  return <></>
}
