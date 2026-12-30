import { toPlainKeys } from './letterKeys'
import { straightenQuotes } from './text'

/** What each finger types, from the left little finger to the right one. The same as in the picture of the hands. */
const FINGER_KEYS = ['`12qaz', '3wsx', '4edc', '56rfvtgb', '7yhnujm', '8ik,', '9ol.', "0-=p[]\\;'/"]
export const THUMB = FINGER_KEYS.length

/** Where the fingers wait. */
const HOME_KEYS = 'asdfjkl;'

/** The signs above the others on an American keyboard. */
const SIGNS = '~!@#$%^&*()_+{}|:"<>?'
const SIGN_KEYS = "`1234567890-=[]\\;',./"

export const LETTER_ROWS = ['qwertyuiop', 'asdfghjkl;', 'zxcvbnm,./']
export const ALL_ROWS = ['`1234567890-=', 'qwertyuiop[]\\', "asdfghjkl;'", 'zxcvbnm,./']

export type KeyPlace = {
  key: string
  /** The left little finger is 0, and the right one 7. */
  finger: number
  homeKey?: string
  isShifted: boolean
}

/** The key for a character, or nothing when the usual keyboard has none. */
export function findKey(char: string | undefined): KeyPlace | undefined {
  if (!char) return undefined
  if (char === ' ') return { key: ' ', finger: THUMB, isShifted: false }
  const sign = SIGNS.indexOf(char)
  const key = sign >= 0 ? SIGN_KEYS[sign] : char.toLowerCase()
  const finger = FINGER_KEYS.findIndex((keys) => keys.includes(key))
  if (finger < 0) return undefined
  return { key, finger, homeKey: HOME_KEYS[finger], isShifted: key !== char }
}

/** The character to press for a letter of a word, after `typedCount` of its keys: the second s for ß, the e for œ. */
export function getCharToPress(letter: string, typedCount: number, isIgnoreCase: boolean): string | undefined {
  const keys = toPlainKeys(letter)
  if (keys.length === 0) return straightenQuotes(letter)
  const key = keys[typedCount]
  // Only the first key of Œ has to be a capital.
  const isCapital = typedCount === 0 && letter !== letter.toLowerCase()
  return !isIgnoreCase && isCapital ? key?.toUpperCase() : key
}

/** Whether a word takes more than the three rows of letters. */
export function needsAllRows(word: string, isIgnoreCase: boolean): boolean {
  return Array.from(word).some((letter) => {
    const place = findKey(getCharToPress(letter, 0, isIgnoreCase))
    return place !== undefined && place.key !== ' ' && (place.isShifted || !LETTER_ROWS.some((row) => row.includes(place.key)))
  })
}
