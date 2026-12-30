import type { WordDictationType } from '@/typings'
import { isHangul } from '@/utils/hangul'
import { withoutAccent } from '@/utils/text'

export const DICTATION_TYPES: WordDictationType[] = ['hideAll', 'hideVowel', 'hideConsonant', 'randomHide']

const VOWELS = ['A', 'E', 'I', 'O', 'U']

const isLetter = (char: string) => /\p{L}/u.test(char)

/** For each letter whether a random choice shows it. At least one is hidden, because a word in full is no dictation. */
export function chooseRandomLetters(text: string, random = Math.random): boolean[] {
  const characters = text.split('')
  const chosen = characters.map(() => random() > 0.4)
  const letters = characters.flatMap((char, index) => (isLetter(char) ? [index] : []))
  if (letters.length > 0 && letters.every((index) => chosen[index])) chosen[letters[Math.floor(random() * letters.length)]] = false
  return chosen
}

/** Whether a dictation hides a letter. */
export function isLetterHidden(type: WordDictationType, letter: string, isChosen: boolean): boolean {
  if (type === 'hideAll') return true
  if (type === 'randomHide') return !isChosen
  // Each syllable has both.
  if (isHangul(letter)) return true
  const isVowel = VOWELS.includes(withoutAccent(letter).toUpperCase())
  return type === 'hideVowel' ? isVowel : !isVowel
}
