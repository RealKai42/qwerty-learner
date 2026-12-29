import type { WordPronunciationIconRef } from '@/components/WordPronunciationIcon'
import { useExampleReader } from '@/hooks/useExampleReader'
import { useStableCallback } from '@/hooks/useStableCallback'
import { pronunciationConfigAtom } from '@/store'
import { isKeyTaken } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import type { RefObject } from 'react'
import { useEffect, useRef } from 'react'

/** In ms. How often to look whether the word has been read, and how long to wait for it at most. */
const WORD_CHECK = 100
const WORD_TIMEOUT = 2500

type ExampleSoundOptions = {
  /** The English sentence, once it has loaded. */
  text?: string
  /** It would tell the word. */
  isHidden: boolean
  /** The letters belong to the word. */
  isTyping: boolean
  /** The answer is there. */
  isOpen: boolean
  wordRef: RefObject<WordPronunciationIconRef>
}

/** Reads the example of a card: with its button, with the key S, and by itself with the answer, until the user has judged it. */
export function useExampleSound({ text, isHidden, isTyping, isOpen, wordRef }: ExampleSoundOptions) {
  const { isOpen: isAutoPlay } = useAtomValue(pronunciationConfigAtom)
  const reader = useExampleReader(isHidden ? undefined : text, wordRef)
  const { read } = reader
  const timerRef = useRef(0)
  // Whatever the user does with a sound, the example does not come by itself any more.
  const stop = useStableCallback(() => {
    window.clearTimeout(timerRef.current)
    reader.stop()
  })
  const toggle = useStableCallback(() => {
    window.clearTimeout(timerRef.current)
    reader.toggle()
  })

  const isWaiting = isOpen && isAutoPlay && text !== undefined
  useEffect(() => {
    if (!isWaiting) return
    const start = performance.now()
    // The word is read first. It has only just come when the user has typed it, or has turned the card over quickly.
    const readAfterWord = () => {
      if ((wordRef.current?.isPlaying() || wordRef.current?.isExpected()) && performance.now() - start < WORD_TIMEOUT)
        timerRef.current = window.setTimeout(readAfterWord, WORD_CHECK)
      else read()
    }
    readAfterWord()
    return stop
  }, [isWaiting, read, stop, wordRef])

  const onKeyDown = useStableCallback((event: KeyboardEvent) => {
    if (event.isComposing || isTyping || event.key.toLowerCase() !== 's' || isKeyTaken(event)) return
    if (event.metaKey || event.ctrlKey || event.altKey || !text || isHidden) return
    event.preventDefault()
    if (!event.repeat) toggle()
  })
  useEffect(() => {
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onKeyDown])

  return { ...reader, stop, toggle }
}
