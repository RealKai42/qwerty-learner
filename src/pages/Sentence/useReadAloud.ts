import { pronunciationConfigAtom } from '@/store'
import { speakEnglish, stopSpeaking } from '@/utils/englishVoice'
import { useAtomValue } from 'jotai'
import { useCallback, useEffect, useMemo, useRef } from 'react'

/** Reads one sentence at a time. Youdao, which reads the words, has almost no sentences, so this is a voice of the system. */
export type ReadAloud = {
  read: (text: string) => void
  /** Before the first key or click, browsers do not play anything. Then `readPending` reads it, unless something else was read. */
  readWhenAllowed: (text: string) => void
  readPending: () => void
  /** Which sentence `readCurrent` reads. */
  setCurrent: (text: string) => void
  readCurrent: () => void
  stop: () => void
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
    stopSpeaking()
  }, [])
  const read = useCallback((text: string) => {
    pendingRef.current = undefined
    speakEnglish(text, configRef.current)
  }, [])
  const readWhenAllowed = useCallback(
    (text: string) => {
      if (hasBeenActive()) return read(text)
      stop()
      pendingRef.current = text
    },
    [read, stop],
  )
  const readPending = useCallback(() => {
    if (pendingRef.current) read(pendingRef.current)
  }, [read])

  useEffect(() => stop, [type, stop])

  const setCurrent = useCallback((text: string) => {
    currentRef.current = text
  }, [])
  const readCurrent = useCallback(() => {
    if (currentRef.current) read(currentRef.current)
  }, [read])

  return useMemo(
    () => ({ read, readWhenAllowed, readPending, setCurrent, readCurrent, stop }),
    [read, readCurrent, readPending, readWhenAllowed, setCurrent, stop],
  )
}
