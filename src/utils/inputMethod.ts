import type { LanguageType } from '@/typings'

/** The other languages read key presses directly, so an on-screen keyboard never opens for them. */
export function usesTextArea(language: LanguageType): boolean {
  return !['en', 'de', 'fr', 'es', 'it', 'pt', 'id', 'romaji', 'ko', 'ru'].includes(language)
}

/** Words of these languages have only characters of a Latin keyboard, but their text area turns a Chinese input method on. */
export function canReadKeys(language: LanguageType): boolean {
  return language === 'code' || language === 'id'
}

// What the keys of a Latin keyboard give while a Chinese input method is on.
const IME_PUNCTUATION: Record<string, string | undefined> = {
  '，': ',<',
  '。': '.>',
  '、': '/\\',
  '《': '<',
  '》': '>',
  '【': '[',
  '】': ']',
  '「': '{[',
  '」': '}]',
  '『': '{',
  '』': '}',
  '〔': '[',
  '〕': ']',
  '￥': '$',
  '¥': '$',
  '…': '^',
  '—': '_',
  '·': '`',
  '・': '/',
}

/** The expected character, when the key that types it gave this text through a Chinese input method. */
export function readImePunctuation(text: string, expected: string): string | undefined {
  // One key gives "……" or "——".
  const char = text[0]
  if (!expected || !char || text.split('').some((other) => other !== char)) return undefined
  if (IME_PUNCTUATION[char]?.includes(expected)) return expected
  // The full-width forms are in the order of ASCII.
  const isFullWidth = char >= '\uff01' && char <= '\uff5e'
  return isFullWidth && String.fromCharCode(char.charCodeAt(0) - 0xfee0) === expected ? expected : undefined
}
