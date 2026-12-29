import type { WordPronunciationIconRef } from '@/components/WordPronunciationIcon'
import { useStableCallback } from '@/hooks/useStableCallback'
import { pronunciationConfigAtom } from '@/store'
import { isKeyTaken } from '@/utils/hotkeys'
import { readText, setIsWordChosen, stopReading, unloadSounds } from '@/utils/sentenceVoice'
import { unlockWordSounds } from '@/utils/wordSounds'
import { useAtomValue } from 'jotai'
import type { RefObject } from 'react'
import { useEffect, useRef, useState } from 'react'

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
  const { type, volume, rate, isOpen: isAutoPlay } = useAtomValue(pronunciationConfigAtom)
  const [isReading, setIsReading] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)
  const timerRef = useRef(0)

  const stop = useStableCallback(() => {
    window.clearTimeout(timerRef.current)
    stopReading()
    setIsReading(false)
  })
  const read = useStableCallback(() => {
    if (!text || isHidden) return
    window.clearTimeout(timerRef.current)
    // Two voices at once can't be understood.
    wordRef.current?.stop()
    setHasFailed(false)
    setIsReading(true)
    readText(text, { volume, rate, isBritish: type === 'uk' }, (hasSound) => {
      setIsReading(false)
      setHasFailed(!hasSound)
    })
  })
  const toggle = useStableCallback(() => (isReading ? stop() : read()))

  useEffect(() => {
    // That choice is for the typing of sentences. Here, a sentence is always read as a whole.
    setIsWordChosen(false)
    unlockWordSounds()
    return () => {
      window.clearTimeout(timerRef.current)
      stopReading()
    }
  }, [])
  // Another accent has other sounds.
  useEffect(() => unloadSounds, [type])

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

  return { isReading, hasFailed, stop, toggle }
}
