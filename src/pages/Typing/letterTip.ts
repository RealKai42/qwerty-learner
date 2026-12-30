import { knownLetterKeysAtom } from '@/store'
import type { LanguageType } from '@/typings'
import { useAtom } from 'jotai'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

const PLAIN_KEYS: Record<string, string> = { ä: 'a', ö: 'o', ü: 'u', ß: 'ss' }

/**
 * How to type a German letter that the keyboard does not have. Nobody guesses the `ss` for ß, so the first word with one says it.
 * The others are said after a mistake. Once a letter has been typed right, there is nothing more to say about it.
 */
export function useLetterTip(language: LanguageType) {
  const { t } = useTranslation()
  const [known, setKnown] = useAtom(knownLetterKeysAtom)
  const [missed, setMissed] = useState<string>()

  const toLetter = (char: string | undefined) => {
    const letter = char?.toLowerCase()
    return language === 'de' && letter && letter in PLAIN_KEYS && !known.includes(letter) ? letter : undefined
  }

  return {
    /** Only for a letter that is on show: the tip would give a hidden one away. */
    getLetterTip(text: string, isShown: (index: number) => boolean, isDone: boolean): string | undefined {
      if (isDone) return undefined
      const sharpS = text.indexOf('ß')
      const letter = toLetter(missed) ?? (sharpS >= 0 && isShown(sharpS) ? toLetter('ß') : undefined)
      return letter && t('practice.letterTip', { letter, keys: PLAIN_KEYS[letter] })
    },
    /** A letter was typed right. */
    noteLetter(char: string | undefined) {
      const letter = toLetter(char)
      if (letter) setKnown([...known, letter])
    },
    noteMissedLetter: (char: string | undefined) => setMissed(toLetter(char)),
  }
}
