import { pronunciationConfigAtom } from '@/store'
import { preloadSentence, readSentence, stopSentence, unloadSentences } from '@/utils/sentenceVoice'
import { unlockWordSounds } from '@/utils/wordSounds'
import { useAtomValue } from 'jotai'
import { useCallback, useEffect, useMemo, useRef } from 'react'

/** Reads one sentence at a time. */
export type ReadAloud = {
  read: (text: string) => void
  /** Before the first key or click, browsers do not play anything. Then `readPending` reads it, unless something else was read. */
  readWhenAllowed: (text: string) => void
  readPending: () => void
  /** Which sentence `readCurrent` reads. */
  setCurrent: (text: string) => void
  readCurrent: () => void
  stop: () => void
  /** Gets the sounds of the next sentence, so that it starts without a delay. */
  preload: (text: string) => void
}

const hasBeenActive = () =>
  (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? false

export function useReadAloud(): ReadAloud {
  const { type, volume, rate } = useAtomValue(pronunciationConfigAtom)
  const configRef = useRef({ volume, rate, isBritish: type === 'uk' })
  configRef.current = { volume, rate, isBritish: type === 'uk' }
  /** The sentence for `readPending`. */
  const pendingRef = useRef<string>()
  const currentRef = useRef('')

  const stop = useCallback(() => {
    pendingRef.current = undefined
    stopSentence()
  }, [])
  const read = useCallback((text: string) => {
    pendingRef.current = undefined
    readSentence(text, configRef.current)
  }, [])
  const preload = useCallback((text: string) => preloadSentence(text, configRef.current.isBritish), [])
  const readWhenAllowed = useCallback(
    (text: string) => {
      if (hasBeenActive()) return read(text)
      stop()
      pendingRef.current = text
      preload(text)
    },
    [preload, read, stop],
  )
  const readPending = useCallback(() => {
    if (pendingRef.current) read(pendingRef.current)
  }, [read])

  // Another accent has other sounds.
  useEffect(() => unloadSentences, [type])
  useEffect(() => {
    // Before the listeners of the page, which may read a sentence at once.
    const unlock = () => {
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

  const setCurrent = useCallback((text: string) => {
    currentRef.current = text
  }, [])
  const readCurrent = useCallback(() => {
    if (currentRef.current) read(currentRef.current)
  }, [read])

  return useMemo(
    () => ({ read, readWhenAllowed, readPending, setCurrent, readCurrent, stop, preload }),
    [preload, read, readCurrent, readPending, readWhenAllowed, setCurrent, stop],
  )
}
