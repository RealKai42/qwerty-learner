import type { WordDictationType } from '@/typings'
import { withoutAccent } from '@/utils'

export const DICTATION_TYPES: WordDictationType[] = ['hideAll', 'hideVowel', 'hideConsonant', 'randomHide']

const VOWELS = ['A', 'E', 'I', 'O', 'U']

/** For each letter whether a random choice would show it. */
export const chooseRandomLetters = (text: string) => text.split('').map(() => Math.random() > 0.4)

/** Whether a dictation hides a letter. */
export function isLetterHidden(type: WordDictationType, letter: string, isChosen: boolean): boolean {
  if (type === 'hideAll') return true
  if (type === 'randomHide') return !isChosen
  const isVowel = VOWELS.includes(withoutAccent(letter).toUpperCase())
  return type === 'hideVowel' ? isVowel : !isVowel
}
