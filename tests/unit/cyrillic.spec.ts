import { WordTyping } from '@/pages/Typing/phone/WordTyping'
import { createLayout, isNeighbour, keyAt } from '@/pages/Typing/phone/keyLayout'
import { RUSSIAN_ROWS, findStress, readRussianKey } from '@/utils/cyrillic'
import { NO_OPEN_KEYS, hasAccent, readLetterKey, toPlainKeys } from '@/utils/letterKeys'
import { drawHidden, getPlainWord, getShownWord } from '@/utils/writtenWord'
import { expect, test } from '@playwright/test'
import fs from 'node:fs'

const words: { name: string; notation?: string; trans: string[] }[] = JSON.parse(
  fs.readFileSync('public/dicts/Russian_Gaozhong.json', 'utf-8'),
)
const press = (key: string, code: string, shiftKey = false) => readRussianKey({ key, code, shiftKey })
/** The place of a letter on the usual Russian keyboard. */
const CODES = new Map(RUSSIAN_ROWS.flat().map(({ letter, code }) => [letter, code]))

test('a key is read by its place, whatever the keyboard', () => {
  expect(['q', 'w', 'e'].map((key) => press(key, `Key${key.toUpperCase()}`))).toEqual(['й', 'ц', 'у'])
  expect(press('[', 'BracketLeft')).toBe('х')
  expect(press('；', 'Semicolon')).toBe('ж')
  expect(press('Process', 'KeyF')).toBe('а')
  expect(press('F', 'KeyF', true)).toBe('А')
  expect(press('`', 'Backquote')).toBe('ё')
  expect(press('/', 'Slash')).toBe('.')
  expect(press('1', 'Digit1')).toBeUndefined()
})

test('the letter of a Russian keyboard counts, in whatever order its letters are', () => {
  expect(press('к', 'KeyR')).toBe('к')
  // A phonetic keyboard has к on K and я on Q.
  expect(press('к', 'KeyK')).toBe('к')
  expect(press('я', 'KeyQ')).toBe('я')
  expect(press('э', 'Slash')).toBe('э')
})

test('ё can be typed as е, and й and и are two letters', () => {
  expect(hasAccent('ё')).toBe(true)
  expect(hasAccent('й')).toBe(false)
  const read = (expected: string, key: string) => readLetterKey(expected, key, NO_OPEN_KEYS, true).kind
  expect(read('ё', 'ё')).toBe(read('т', 'т'))
  expect(read('ё', 'е')).not.toBe('other')
  expect(read('й', 'и')).toBe('other')
  expect(read('е', 'ё')).toBe('other')
  expect([toPlainKeys('Ё'), toPlainKeys('й')]).toEqual([['е'], ['й']])
})

test('every letter of the dictionary has a key, and every word can be typed on a phone', () => {
  const { keys } = createLayout(390, 54, { alphabet: 'russian' })
  const wrong = words.filter(({ name }) => {
    const letters = name.toLowerCase().replace(/[ -]/g, '')
    const taps = Array.from(letters.replace(/ё/g, 'е').replace(/ъ/g, 'ь'))
    const word = new WordTyping(name, true)
    taps.forEach((letter, index) => word.type(letter, 1000 + index * 400))
    const hasKeys = taps.every((letter) => keys[letter]) && Array.from(letters).every((letter) => letter === 'ё' || CODES.has(letter))
    return !hasKeys || !word.isDone || word.wrongCount > 0
  })
  expect(wrong).toEqual([])
})

test('from memory on a phone, ё and ъ are noted when their key gave another letter', () => {
  const type = (name: string, letters: string) => {
    const word = new WordTyping(name, false)
    Array.from(letters).forEach((letter, index) => word.type(letter, 1000 + index * 400))
    return { isDone: word.isDone, wrongCount: word.wrongCount, noted: word.noted }
  }
  expect(type('счёт', 'счет')).toEqual({ isDone: true, wrongCount: 0, noted: [2] })
  expect(type('объект', 'обьект')).toEqual({ isDone: true, wrongCount: 0, noted: [2] })
  expect(type('сок', 'сок')).toEqual({ isDone: true, wrongCount: 0, noted: [] })
})

test('the Russian keys of a phone fill the screen and do not overlap', () => {
  for (const width of [320, 390, 844]) {
    const layout = createLayout(width, 54, { alphabet: 'russian' })
    expect(Object.keys(layout.keys)).toHaveLength(31)
    for (const [letter, { x, y }] of Object.entries(layout.keys)) {
      expect(x - layout.unit / 2).toBeGreaterThanOrEqual(0)
      expect(x + layout.unit / 2).toBeLessThanOrEqual(width)
      expect(keyAt(layout, x, y)).toBe(letter)
    }
  }
  expect(isNeighbour('а', 'п')).toBe(true)
  expect(isNeighbour('й', 'ю')).toBe(false)
})

test('the stress is on one letter of each word, a vowel, and belongs to its spelling', () => {
  expect(findStress('соба́ка')).toEqual([3])
  expect(findStress('Но́вый го́д')).toEqual([1, 7])
  expect(findStress(undefined)).toEqual([])
  for (const { name, notation } of words) {
    if (!notation) {
      // One vowel, or ё, needs no mark.
      expect([name, /ё/.test(name) || (name.match(/[аеиоуыэюя]/gi) ?? []).length <= 1 || / /.test(name)]).toEqual([name, true])
      continue
    }
    expect(notation.replace(/\u0301/g, '')).toBe(name)
    for (const place of findStress(notation)) expect(name[place]).toMatch(/[аеиоуыэюя]/i)
  }
})

test('lists show the stress', () => {
  const word = { name: 'собака', notation: 'соба́ка', trans: ['狗'] }
  expect([getShownWord(word, 'ru'), getPlainWord(word, 'ru')]).toEqual(['соба́ка', 'соба́ка'])
  expect(drawHidden('соба́ка')).toBe('______')
  expect(getShownWord({ ...word, notation: undefined }, 'ru')).toBe('собака')
})
