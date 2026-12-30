import type { WordUpdateAction } from '../InputHandler'
import { getCharacter } from '@/pages/Sentence/keys'
import { CurrentWordContext } from '@/pages/Typing/store'
import { currentDictInfoAtom } from '@/store'
import { isImeText, isLegal } from '@/utils'
import { canReadKeys } from '@/utils/inputMethod'
import { hasLatinAccents, readKeyOfLanguage } from '@/utils/letterKeys'
import { useAtomValue } from 'jotai'
import { useContext, useLayoutEffect, useRef } from 'react'

export default function KeyEventHandler({
  readKeys = 0,
  updateInput,
  onImeText,
}: {
  /** How many of the next key presses were already read from the input method. */
  readKeys?: number
  updateInput: (updateObj: WordUpdateAction) => void
  onImeText?: () => void
}) {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { isTyping } = useContext(CurrentWordContext)!

  const { language } = useAtomValue(currentDictInfoAtom)
  const isReadByPlace = language === 'ko' || language === 'ru'
  const isLatin = canReadKeys(language) || isReadByPlace
  const hasAccents = hasLatinAccents(language)
  const readKeysRef = useRef(readKeys)

  // The listeners stay in place while the word changes, and always call the latest handlers.
  const handlersRef = useRef({ updateInput, onImeText })
  useLayoutEffect(() => {
    handlersRef.current = { updateInput, onImeText }
  })

  useLayoutEffect(() => {
    if (!isTyping) return

    const onKeydown = (e: KeyboardEvent) => {
      if (e.key === 'Backspace' && !e.isComposing && !e.altKey && !e.ctrlKey && !e.metaKey) {
        // Some browsers go back a page on this key. An IME (229) and a text field keep their own use of it.
        const isInField = e.target instanceof HTMLElement && e.target.matches('input, textarea, [contenteditable]')
        if (e.keyCode !== 229 && !isInField) e.preventDefault()
        handlersRef.current.updateInput({ type: 'delete', length: 1 })
        return
      }

      // The place of the key is enough. A Korean, Russian or Chinese input method may be on, and may think that it composes something.
      const letter = !e.altKey && !e.ctrlKey && !e.metaKey ? readKeyOfLanguage(e, language) : undefined
      if (letter) {
        // Firefox uses the key of э for find-as-you-type.
        if (e.code === 'Quote' || e.code === 'Slash') e.preventDefault()
        if (!e.repeat) handlersRef.current.updateInput({ type: 'add', value: letter, event: e })
        return
      }

      // Composition and auto-repeat are not committed letters.
      if (e.isComposing || e.repeat) return
      const isTaken = e.keyCode === 229 || e.key === 'Process'
      // The input method took this key for the text area just before it went away. It types nothing now.
      if (isTaken && (!isLatin || e.key === 'Dead' || (e.target instanceof HTMLElement && e.target.matches('input, textarea')))) return

      const char = isTaken ? getCharacter(e) : e.key
      if (isTaken && char && readKeysRef.current > 0) {
        readKeysRef.current -= 1
        return
      }

      // Option+S on a Mac gives ß, and so does AltGr+S on the international keyboard. Windows reports AltGr as Ctrl+Alt.
      const isAccented = hasAccents && !e.metaKey && e.altKey && /^[\u00c0-\u024f]$/.test(char)
      if (isLegal(char) && ((!e.altKey && !e.ctrlKey && !e.metaKey) || isAccented)) {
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
  }, [isTyping, isLatin, hasAccents, language])

  return <></>
}
