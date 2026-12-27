import { straightenQuotes } from '@/utils'

const FULL_WIDTH: Record<string, string | undefined> = {
  '，': ',',
  '。': '.',
  '？': '?',
  '！': '!',
  '；': ';',
  '：': ':',
  '（': '(',
  '）': ')',
  '、': '/',
  '％': '%',
  '￥': '$',
  '\u3000': ' ',
}

const KEYS: Record<string, string | undefined> = {
  Space: ' ',
  Comma: ',<',
  Period: '.>',
  Quote: '\'"',
  Semicolon: ';:',
  Slash: '/?',
  Minus: '-_',
}
const SHIFTED_DIGITS = ')!@#$%^&*('

/**
 * The character of a key press, or nothing for other keys. While a Chinese input method takes the key, the browser
 * only tells which key it is, so the character comes from its place on the keyboard.
 */
export function getCharacter(event: KeyboardEvent): string {
  const isTaken = event.keyCode === 229 || event.isComposing || event.key === 'Process'
  if (!isTaken) return event.key.length === 1 ? (FULL_WIDTH[event.key] ?? straightenQuotes(event.key)) : ''

  const { code, shiftKey } = event
  if (/^Key[A-Z]$/.test(code)) return shiftKey ? code[3] : code[3].toLowerCase()
  if (/^Digit\d$/.test(code)) return shiftKey ? SHIFTED_DIGITS[Number(code[5])] : code[5]
  const characters = KEYS[code] ?? ''
  return characters[shiftKey ? 1 : 0] ?? characters[0] ?? ''
}
