import { knownLetterKeysAtom } from '@/store'
import type { LanguageType } from '@/typings'
import { hasLetterKeys, toPlainKeys } from '@/utils/letterKeys'
import { useAtom } from 'jotai'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

const toKeys = (letter: string) => toPlainKeys(letter).join('')

/**
 * How to type a letter that the keyboard does not have. Nobody guesses the `ss` for ß or the `oe` for œ, so the first word with one says it.
 * The others are said after a mistake. Once a letter has been typed right, there is nothing more to say about it.
 */
export function useLetterTip(language: LanguageType) {
  const { t } = useTranslation()
  const [known, setKnown] = useAtom(knownLetterKeysAtom)
  const [missed, setMissed] = useState<string>()

  const toLetter = (char: string | undefined) => {
    const letter = char?.toLowerCase()
    if (!letter || !hasLetterKeys(language) || language === 'ko' || known.includes(letter)) return undefined
    return toPlainKeys(letter).length > 0 && toKeys(letter) !== letter ? letter : undefined
  }

  return {
    /** Only for a letter that is on show: the tip would give a hidden one away. */
    getLetterTip(text: string, isShown: (index: number) => boolean, isDone: boolean): string | undefined {
      if (isDone) return undefined
      const pairAt = Array.from(text).findIndex((char) => toKeys(char).length > 1)
      const letter = toLetter(missed) ?? (pairAt >= 0 && isShown(pairAt) ? toLetter(text[pairAt]) : undefined)
      return letter && t('practice.letterTip', { letter, keys: toKeys(letter) })
    },
    /** A letter was typed right. */
    noteLetter(char: string | undefined) {
      const letter = toLetter(char)
      if (letter) setKnown([...known, letter])
    },
    noteMissedLetter: (char: string | undefined) => setMissed(toLetter(char)),
  }
}
