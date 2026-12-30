/** How Korean is typed: letter by letter, by the place of each key, as on every Korean keyboard (두벌식). */

const INITIALS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
const VOWELS = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'
const FINALS = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'

/** Letters that are typed as two. */
const PAIRS: Record<string, string> = {
  ㅘ: 'ㅗㅏ',
  ㅙ: 'ㅗㅐ',
  ㅚ: 'ㅗㅣ',
  ㅝ: 'ㅜㅓ',
  ㅞ: 'ㅜㅔ',
  ㅟ: 'ㅜㅣ',
  ㅢ: 'ㅡㅣ',
  ㄳ: 'ㄱㅅ',
  ㄵ: 'ㄴㅈ',
  ㄶ: 'ㄴㅎ',
  ㄺ: 'ㄹㄱ',
  ㄻ: 'ㄹㅁ',
  ㄼ: 'ㄹㅂ',
  ㄽ: 'ㄹㅅ',
  ㄾ: 'ㄹㅌ',
  ㄿ: 'ㄹㅍ',
  ㅀ: 'ㄹㅎ',
  ㅄ: 'ㅂㅅ',
}

/** The Korean letters on the keys of a Latin keyboard. A capital is the key with Shift. */
export const HANGUL_KEYS: Record<string, string | undefined> = Object.fromEntries(
  Array.from('qwertyuiopasdfghjklzxcvbnmQWERTOP', (key, index) => [
    key,
    'ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔㅁㄴㅇㄹㅎㅗㅓㅏㅣㅋㅌㅊㅍㅠㅜㅡㅃㅉㄸㄲㅆㅒㅖ'[index],
  ]),
)
const KEY_OF = Object.fromEntries(Object.entries(HANGUL_KEYS).map(([key, letter]) => [letter, key]))

const FIRST = 0xac00
const LAST = 0xd7a3

export const isHangul = (char: string | undefined) => char !== undefined && char >= '\uac00' && char <= '\ud7a3'
export const hasHangul = (text: string) => /[\uac00-\ud7a3]/.test(text)

/** The letters of a syllable in the order in which they are typed: 과 is ㄱ, ㅗ, ㅏ. Empty for any other character. */
export function splitHangul(syllable: string): string[] {
  const code = syllable.charCodeAt(0)
  if (!(code >= FIRST && code <= LAST)) return []
  const index = code - FIRST
  const parts = [INITIALS[Math.floor(index / 588)], VOWELS[Math.floor((index % 588) / 28)], FINALS[index % 28]]
  return parts.filter((part) => part !== ' ').flatMap((part) => (PAIRS[part] ?? part).split(''))
}

/** What the first letters of a syllable look like together. */
export function joinHangul(letters: string[]): string {
  const [initial, ...others] = letters
  const join = (parts: string[]) => {
    const text = parts.join('')
    return Object.keys(PAIRS).find((pair) => PAIRS[pair] === text) ?? text
  }
  const vowel = join(others.filter((letter) => VOWELS.includes(letter)))
  const final = join(others.filter((letter) => !VOWELS.includes(letter)))
  if (!initial || !vowel) return initial ?? ''
  const code = FIRST + INITIALS.indexOf(initial) * 588 + VOWELS.indexOf(vowel) * 28 + Math.max(0, FINALS.indexOf(final || ' '))
  return String.fromCharCode(code)
}

/** The key for a Korean letter, as in HANGUL_KEYS. */
export const keyOfHangul = (letter: string): string | undefined => KEY_OF[letter]

/** The Korean letter of a key press. Only the place of the key counts, whatever keyboard or input method is on. */
export function readHangulKey({ code, shiftKey }: Pick<KeyboardEvent, 'code' | 'shiftKey'>): string | undefined {
  const key = /^Key([A-Z])$/.exec(code)?.[1]
  if (!key) return undefined
  return (shiftKey ? HANGUL_KEYS[key] : undefined) ?? HANGUL_KEYS[key.toLowerCase()]
}
