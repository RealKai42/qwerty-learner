import { pronunciationConfigAtom } from '@/store'
import { sentenceConfigAtom } from '@/store/sentenceAtom'
import type { LanguageType } from '@/typings'
import { readSentence, readWord, setIsWordChosen, setVoiceLanguage, stopReading, stopSentence, unloadSounds } from '@/utils/sentenceVoice'
import { preloadWords, unlockWordSounds } from '@/utils/wordSounds'
import { useAtomValue } from 'jotai'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'

/** Reads one sentence at a time, or one word if the user has chosen that, or this computer cannot read sentences. */
export type ReadAloud = {
  /** `onNoVoice` is called when the sentence has to be read word by word. */
  read: (text: string, onNoVoice?: () => void) => void
  /** Before the first key or click, browsers do not play anything. Then `readPending` reads it, unless something else was read. */
  readWhenAllowed: (text: string, onNoVoice?: () => void) => void
  readPending: () => void
  /** Does nothing where sentences are read as a whole. */
  readWord: (word: string) => void
  /** What `readCurrent` reads. */
  setCurrent: (text: string, getWord: () => string) => void
  readCurrent: () => void
  /** Stops the sentence, but lets a single word end. */
  stopSentence: () => void
  stop: () => void
  /** Gets the sounds of the words, so that they start without a delay. */
  preload: (text: string) => void
}

/** For browsers that do not tell, such as Safari before 16.4. */
let hasPressed = false
const hasBeenActive = () =>
  (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? hasPressed

export function useReadAloud(language: LanguageType = 'en'): ReadAloud {
  const { type, volume, rate } = useAtomValue(pronunciationConfigAtom)
  const configRef = useRef({ volume, rate, isBritish: type === 'uk' })
  configRef.current = { volume, rate, isBritish: type === 'uk' }
  /** The sentence for `readPending`. */
  const pendingRef = useRef<() => void>()
  const currentRef = useRef<{ text: string; getWord: () => string }>()

  const isWordChosen = useAtomValue(sentenceConfigAtom).readBy === 'word'
  // Before the practice reads its first sentence.
  useLayoutEffect(() => setVoiceLanguage(language), [language])
  useLayoutEffect(() => setIsWordChosen(isWordChosen), [isWordChosen])

  // Another accent has other sounds.
  useEffect(() => unloadSounds, [type])
  useEffect(() => {
    // Before the listeners of the page, which may read something at once.
    const unlock = () => {
      hasPressed = true
      unlockWordSounds()
      removeListeners()
    }
    const removeListeners = () => {
      window.removeEventListener('keydown', unlock, true)
      window.removeEventListener('pointerup', unlock, true)
    }
    window.addEventListener('keydown', unlock, true)
    window.addEventListener('pointerup', unlock, true)
    return removeListeners
  }, [])

  const read = useCallback((text: string, onNoVoice: () => void = () => undefined) => {
    pendingRef.current = undefined
    readSentence(text, configRef.current, onNoVoice)
  }, [])

  return useMemo(
    () => ({
      read,
      readWhenAllowed: (text, onNoVoice) => {
        if (hasBeenActive()) return read(text, onNoVoice)
        stopReading()
        pendingRef.current = () => read(text, onNoVoice)
      },
      readPending: () => pendingRef.current?.(),
      readWord: (word) => readWord(word, configRef.current),
      setCurrent: (text, getWord) => {
        currentRef.current = { text, getWord }
      },
      readCurrent: () => {
        const { current } = currentRef
        if (current) read(current.text, () => readWord(current.getWord(), configRef.current))
      },
      stopSentence: () => {
        pendingRef.current = undefined
        stopSentence()
      },
      stop: () => {
        pendingRef.current = undefined
        stopReading()
      },
      preload: (text) => preloadWords(text, configRef.current.isBritish),
    }),
    [read],
  )
}
