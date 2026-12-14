/**
 * 轻微输入错误：空格/逗号/连字符等排版差异。
 * 仍提示错误，但不计入错词、不加练、不写入错题本。
 */
const MINOR_SYMBOLS = new Set([' ', ',', '.', '。', '-', '‐', '‑', '–', '—'])

export function isMinorTypingError(inputChar: string, correctChar: string, inputLength: number): boolean {
  if (!inputChar || !correctChar || inputChar === correctChar) return false

  // 新词界面第一个字符是空格：通常是用户想跳过上一个词的朗读，
  // 但朗读已自动结束、界面已切到新词。
  if (inputLength === 1 && inputChar === ' ') return true

  return MINOR_SYMBOLS.has(inputChar) && MINOR_SYMBOLS.has(correctChar)
}

const QWERTY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']

function positionOf(char: string): { row: number; col: number } | null {
  const normalized = char.toLowerCase()
  for (let row = 0; row < QWERTY_ROWS.length; row += 1) {
    const col = QWERTY_ROWS[row].indexOf(normalized)
    if (col >= 0) return { row, col }
  }
  return null
}

/** 仅判断 QWERTY 同排左右相邻字母；不做上下、斜角或同指近似 */
export function isAdjacentTypingError(inputChar: string, correctChar: string, code?: string): boolean {
  if (!/^[a-z]$/i.test(inputChar) || !/^[a-z]$/i.test(correctChar)) return false
  if (!code?.startsWith('Key')) return false

  // 如果物理键位产生的字符和实际字符不一致，说明不是 US QWERTY，直接放弃判定。
  const codeChar = code.slice(3).toLowerCase()
  if (codeChar !== inputChar.toLowerCase()) return false

  const input = positionOf(inputChar)
  const correct = positionOf(correctChar)
  return Boolean(input && correct && input.row === correct.row && Math.abs(input.col - correct.col) === 1)
}

export function isInputTypingError(
  inputChar: string,
  correctChar: string,
  inputLength: number,
  code: string | undefined,
  detectMinor: boolean,
  detectAdjacent: boolean,
): boolean {
  if (detectMinor && isMinorTypingError(inputChar, correctChar, inputLength)) return true
  return detectAdjacent && isAdjacentTypingError(inputChar, correctChar, code)
}

export type TypingHand = 'left' | 'right' | 'unknown'

const LEFT_HAND_CODES = new Set([
  'KeyQ',
  'KeyW',
  'KeyE',
  'KeyR',
  'KeyT',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyF',
  'KeyG',
  'KeyZ',
  'KeyX',
  'KeyC',
  'KeyV',
])
const RIGHT_HAND_CODES = new Set(['KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'KeyB', 'KeyN', 'KeyM'])

export function typingHandOf(code?: string): TypingHand {
  if (!code) return 'unknown'
  if (LEFT_HAND_CODES.has(code)) return 'left'
  if (RIGHT_HAND_CODES.has(code)) return 'right'
  return 'unknown'
}

/** 相邻字符转置：当前错字是期望的下一个字符，下一键是期望的当前字符，且左右手不同。 */
export function isHandTransposition(
  actualChar: string,
  expectedChar: string,
  expectedNext: string,
  firstCode: string | undefined,
  secondCode: string | undefined,
): boolean {
  if (!actualChar || !expectedChar || !expectedNext) return false
  const actual = actualChar.toLowerCase()
  const expected = expectedChar.toLowerCase()
  const next = expectedNext.toLowerCase()
  if (actual !== next || actual === expected) return false
  const firstHand = typingHandOf(firstCode)
  const secondHand = typingHandOf(secondCode)
  return firstHand !== 'unknown' && secondHand !== 'unknown' && firstHand !== secondHand
}
