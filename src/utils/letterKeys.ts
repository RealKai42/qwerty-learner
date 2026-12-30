import { isCyrillic, readRussianKey } from './cyrillic'
import { isHangul, joinHangul, keyOfHangul, readHangulKey, splitHangul } from './hangul'
import { withoutAccent } from './text'
import type { LanguageType } from '@/typings'

/** Letters that also have a spelling in plain letters, as people write them without a German keyboard. */
const GERMAN_SPELLINGS: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue' }

/** Letters that are typed as two others. */
const LETTER_PAIRS: Record<string, string> = { ß: 'ss', œ: 'oe', æ: 'ae' }

/** The letters that are typed for one of the text: ㅎ, ㅏ and ㄴ for 한, and two s for ß. Most are typed as they are. */
export const splitLetter = (letter: string): string[] =>
  isHangul(letter) ? splitHangul(letter) : (LETTER_PAIRS[letter.toLowerCase()]?.split('') ?? [letter])

/** What the keys so far leave open. */
export type OpenKeys = {
  /** The keys of a letter that needs more of them: the first `s` of the `ss` for ß, or the `o` of the `oe` for œ, or the ㅎ and ㅏ of 학. */
  typed: string[]
  /** The `e` of `ue` may still follow, after the `u` has already given the ü. */
  spare: string
}

export const NO_OPEN_KEYS: OpenKeys = { typed: [], spare: '' }

export type AccentReading = { open: OpenKeys } & (
  | { kind: 'letter'; letter: string; isPlain: boolean }
  /** Right, but no new letter yet. */
  | { kind: 'half' }
  /** Right, and part of the letter before. */
  | { kind: 'spare' }
  | { kind: 'other' }
)

/** Languages in Latin letters, some of which the usual keyboard does not have. */
export const hasLatinAccents = (language: LanguageType) => ['de', 'fr', 'es'].includes(language)

/** Languages with letters that take more than their own key. */
export const hasLetterKeys = (language: LanguageType) => hasLatinAccents(language) || language === 'ko' || language === 'ru'

/** The letter of a key press in a language with an alphabet of its own, whatever keyboard or input method is on. */
export function readKeyOfLanguage(event: Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey'>, language: LanguageType): string | undefined {
  if (language === 'ko') return readHangulKey(event)
  return language === 'ru' ? readRussianKey(event) : undefined
}

/** Whether the letter is a plain one with a sign on it, as ü or é, and ё, which Russians often type as е. Not ß or й, which have keys of their own. */
export const hasAccent = (letter: string) => /^[a-zе]\p{M}/iu.test(letter.normalize('NFD'))

/** What stands for a letter that is only typed in part, when the word is hidden. */
export const drawTyped = (typed: string[]) => (keyOfHangul(typed[0] ?? '') ? joinHangul(typed) : typed.join(''))

/**
 * Reads a key for a language with letters that the usual keyboard does not have. In German, the letter itself is right, and so
 * is its plain spelling: `u` or `ue` for ü, and `ss` for ß. So are the `e` for é in French and the `n` for ñ in Spanish, and the `е` for ё in Russian. A Korean syllable takes all of its letters.
 */
export function readLetterKey(expected: string | undefined, key: string, open: OpenKeys, isIgnoreCase: boolean): AccentReading {
  const isSame = (letter: string) => (isIgnoreCase ? key.toLowerCase() === letter.toLowerCase() : key === letter)
  const closed = NO_OPEN_KEYS

  if (expected !== undefined && isHangul(expected)) {
    const letters = splitHangul(expected)
    if (letters[open.typed.length] !== key) return { kind: 'other', open: closed }
    const typed = [...open.typed, key]
    return typed.length === letters.length
      ? { kind: 'letter', letter: expected, isPlain: false, open: closed }
      : { kind: 'half', open: { typed, spare: '' } }
  }
  // Latin letters in a Korean word, as in KTX.
  const latin = keyOfHangul(key)
  if (latin) {
    return expected !== undefined && latin.toLowerCase() === expected.toLowerCase()
      ? { kind: 'letter', letter: expected, isPlain: false, open: closed }
      : { kind: 'other', open: closed }
  }

  if (expected !== undefined) {
    if (isSame(expected)) {
      // In säen, the first e after a plain a can be either of the two.
      const spare = open.spare === expected.toLowerCase() ? open.spare : ''
      return { kind: 'letter', letter: expected, isPlain: false, open: { typed: [], spare } }
    }
    const spelling = GERMAN_SPELLINGS[expected.toLowerCase()]
    const pair = LETTER_PAIRS[expected.toLowerCase()]
    if (pair) {
      const at = open.typed.length
      if (key.toLowerCase() === pair[at]) {
        return at > 0
          ? { kind: 'letter', letter: expected, isPlain: false, open: closed }
          : { kind: 'half', open: { typed: [key], spare: '' } }
      }
    } else if (isSame(withoutAccent(expected))) {
      return { kind: 'letter', letter: expected, isPlain: true, open: { typed: [], spare: spelling?.[1] ?? '' } }
    }
  }
  if (open.spare && key.toLowerCase() === open.spare) return { kind: 'spare', open: closed }
  return { kind: 'other', open: closed }
}

/** The keys for a letter, in small letters: those of a Latin keyboard, or of a Russian one. On a phone, a key pressed twice is the one with Shift. */
export function toPlainKeys(char: string): string[] {
  const letters = splitLetter(char)
  if (letters.length > 1) return letters.flatMap(toPlainKeys)
  if (isCyrillic(char)) return [withoutAccent(char).toLowerCase()]
  const key = keyOfHangul(char)
  if (key) return key === key.toLowerCase() ? [key] : [key.toLowerCase(), key.toLowerCase()]
  const plain = (char.normalize('NFD')[0] ?? '').toLowerCase()
  return /^[a-z]$/.test(plain) ? [plain] : []
}
