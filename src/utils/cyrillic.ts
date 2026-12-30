/** How Russian is typed: by the place of each key, as on every Russian keyboard (ЙЦУКЕН), or with the letters of the user's own one. */

/** The rows of the keyboard, each letter with the name of its key and what a Latin keyboard has there. */
export const RUSSIAN_ROWS: { letter: string; code: string; latin: string }[][] = [
  ['йцукенгшщзхъ', 'QWERTYUIOP[]'],
  ['фывапролджэ', "ASDFGHJKL;'"],
  ['ячсмитьбю', 'ZXCVBNM,.'],
].map(([letters, keys]) => Array.from(letters, (letter, index) => ({ letter, code: toCode(keys[index]), latin: keys[index] })))

function toCode(latin: string): string {
  const names: Record<string, string> = {
    '[': 'BracketLeft',
    ']': 'BracketRight',
    ';': 'Semicolon',
    "'": 'Quote',
    ',': 'Comma',
    '.': 'Period',
  }
  return names[latin] ?? `Key${latin}`
}

const LETTERS: Record<string, string | undefined> = {
  ...Object.fromEntries(RUSSIAN_ROWS.flat().map(({ letter, code }) => [code, letter])),
  Backquote: 'ё',
}

export const isCyrillic = (char: string | undefined) => char !== undefined && /^[\u0400-\u04ff]$/.test(char)
export const hasCyrillic = (text: string) => /[\u0400-\u04ff]/.test(text)

/**
 * The letter of a key press. A Russian keyboard of the user gives it, in whatever order its letters are. With any other one, and
 * with a Chinese input method, the place of the key does.
 */
export function readRussianKey({ key, code, shiftKey }: Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey'>): string | undefined {
  if (isCyrillic(key)) return key
  // A letter from a phonetic keyboard can stand where the usual one has a sign, so only the usual place has the period.
  if (code === 'Slash') return shiftKey ? ',' : '.'
  const letter = LETTERS[code]
  return shiftKey ? letter?.toUpperCase() : letter
}

/** The stress, as textbooks mark it: соба́ка. */
export const STRESS = '\u0301'

/** Which letters of the word have the stress, from the word with its marks. */
export function findStress(marked: string | undefined): number[] {
  const places: number[] = []
  Array.from(marked ?? '').forEach((char, index) => {
    if (char === STRESS) places.push(index - places.length - 1)
  })
  return places
}
