import { ALL_ROWS, findKey, getCharToPress, needsAllRows } from '../../src/utils/fingers'
import { expect, test } from '@playwright/test'

test('every key has its finger, as in the picture of the hands', () => {
  const fingers = Array.from("qwertyuiopasdfghjkl;zxcvbnm,./1234567890-=[]\\'", (key) => findKey(key)?.finger).join('')
  expect(fingers).toBe('0123344567' + '0123344567' + '0123344567' + '0012334567' + '777777')
  expect(findKey(' ')).toMatchObject({ key: ' ', finger: 8, isShifted: false })
  expect(findKey('e')).toEqual({ key: 'e', finger: 2, homeKey: 'd', isShifted: false })
})

test('a sign above another one takes Shift', () => {
  expect(findKey('(')).toMatchObject({ key: '9', finger: 6, isShifted: true })
  expect(findKey('_')).toMatchObject({ key: '-', isShifted: true })
  expect(findKey('?')).toMatchObject({ key: '/', isShifted: true })
  expect(findKey('E')).toMatchObject({ key: 'e', isShifted: true })
  expect(findKey('中')).toBeUndefined()
  expect(findKey(undefined)).toBeUndefined()
})

test('every key that a character asks for is on the keyboard', () => {
  for (let code = 33; code < 127; code++) {
    const char = String.fromCharCode(code)
    expect(ALL_ROWS.join(''), char).toContain(findKey(char)?.key ?? 'no key')
  }
})

test('letters without a key of their own are typed with the plain one', () => {
  expect(getCharToPress('é', 0, true)).toBe('e')
  expect(getCharToPress('ß', 0, true)).toBe('s')
  expect(getCharToPress('ß', 1, true)).toBe('s')
  expect(getCharToPress('œ', 1, true)).toBe('e')
  // The first key of Œ gives the capital.
  expect(getCharToPress('Œ', 0, false)).toBe('O')
  expect(getCharToPress('Œ', 1, false)).toBe('e')
  expect(getCharToPress('’', 0, true)).toBe("'")
  expect(getCharToPress('T', 0, true)).toBe('t')
  expect(getCharToPress('T', 0, false)).toBe('T')
  expect(getCharToPress('Ü', 0, false)).toBe('U')
})

test('the numbers and signs come only when a word needs them', () => {
  expect(needsAllRows('ice cream', true)).toBe(false)
  expect(needsAllRows('Tom, etc.', true)).toBe(false)
  expect(needsAllRows('Tom', false)).toBe(true)
  for (const word of ['well-known', "o'clock", 'B2B', 'max()', 'a:b']) expect(needsAllRows(word, true), word).toBe(true)
})
