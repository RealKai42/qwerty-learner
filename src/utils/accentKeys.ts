import { withoutAccent } from './text'
import type { LanguageType } from '@/typings'

/** Letters that also have a spelling in plain letters, as people write them without a German keyboard. */
const GERMAN_SPELLINGS: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }

/** What the keys so far leave open. */
export type OpenKeys = {
  /** The first `s` of `ss` is typed, and the ß comes with the second one. */
  isHalf: boolean
  /** The `e` of `ue` may still follow, after the `u` has already given the ü. */
  spare: string
}

export const NO_OPEN_KEYS: OpenKeys = { isHalf: false, spare: '' }

export type AccentReading = { open: OpenKeys } & (
  | { kind: 'letter'; letter: string; isPlain: boolean }
  /** Right, but no new letter yet. */
  | { kind: 'half' }
  /** Right, and part of the letter before. */
  | { kind: 'spare' }
  | { kind: 'other' }
)

export const hasAccentKeys = (language: LanguageType) => language === 'de'

/**
 * Reads a key for a language with letters that the usual keyboard does not have. The letter itself is right, and so is its
 * plain spelling: `u` or `ue` for ü, and `ss` for ß.
 */
export function readAccentKey(expected: string | undefined, key: string, open: OpenKeys, isIgnoreCase: boolean): AccentReading {
  const isSame = (letter: string) => (isIgnoreCase ? key.toLowerCase() === letter.toLowerCase() : key === letter)
  const closed = NO_OPEN_KEYS

  if (expected !== undefined) {
    if (isSame(expected)) {
      // In säen, the first e after a plain a can be either of the two.
      const spare = open.spare === expected.toLowerCase() ? open.spare : ''
      return { kind: 'letter', letter: expected, isPlain: false, open: { isHalf: false, spare } }
    }
    const spelling = GERMAN_SPELLINGS[expected.toLowerCase()]
    if (expected === 'ß') {
      if (isSame('s')) {
        return open.isHalf
          ? { kind: 'letter', letter: expected, isPlain: false, open: closed }
          : { kind: 'half', open: { isHalf: true, spare: '' } }
      }
    } else if (isSame(withoutAccent(expected))) {
      return { kind: 'letter', letter: expected, isPlain: true, open: { isHalf: false, spare: spelling?.[1] ?? '' } }
    }
  }
  if (open.spare && key.toLowerCase() === open.spare) return { kind: 'spare', open: closed }
  return { kind: 'other', open: closed }
}
