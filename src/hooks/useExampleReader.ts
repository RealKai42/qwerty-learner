import { useStableCallback } from './useStableCallback'
import { useWordAccent } from './useWordAccent'
import type { WordPronunciationIconRef } from '@/components/WordPronunciationIcon'
import { pronunciationConfigAtom } from '@/store'
import type { LanguageType } from '@/typings'
import { readText, setIsWordChosen, setVoiceLanguage, stopReading, unloadSounds } from '@/utils/sentenceVoice'
import { unlockWordSounds } from '@/utils/wordSounds'
import { useAtomValue } from 'jotai'
import type { RefObject } from 'react'
import { useEffect, useState } from 'react'

/** Reads the example of a word that is on show. Only one of the two can be heard at once. */
export function useExampleReader(
  text: string | undefined,
  wordRef: RefObject<WordPronunciationIconRef>,
  language: LanguageType = 'en',
  dict?: string,
) {
  const { volume, rate } = useAtomValue(pronunciationConfigAtom)
  const type = useWordAccent({ language, dict })
  const isBrazilian = type === 'pt-br'
  const [isReading, setIsReading] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)

  const stop = useStableCallback(() => {
    stopReading()
    setIsReading(false)
  })
  const read = useStableCallback(() => {
    if (!text) return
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
    setVoiceLanguage(language, isBrazilian)
    unlockWordSounds()
    return stopReading
  }, [isBrazilian, language])
  useEffect(() => stop, [text, stop])
  // Another accent has other sounds.
  useEffect(() => unloadSounds, [type])

  return { isReading, hasFailed, read, stop, toggle }
}
