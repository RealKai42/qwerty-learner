import { joinHangul, keyOfHangul, readHangulKey, splitHangul } from '@/utils/hangul'
import { NO_OPEN_KEYS, readLetterKey } from '@/utils/letterKeys'
import { expect, test } from '@playwright/test'
import fs from 'fs'

const keys = (word: string) =>
  word
    .split('')
    .flatMap((char) => splitHangul(char).map(keyOfHangul))
    .join('')

test('syllables come apart into the letters of the keyboard', () => {
  expect(splitHangul('과')).toEqual(['ㄱ', 'ㅗ', 'ㅏ'])
  expect(splitHangul('읽')).toEqual(['ㅇ', 'ㅣ', 'ㄹ', 'ㄱ'])
  expect(splitHangul('있')).toEqual(['ㅇ', 'ㅣ', 'ㅆ'])
  expect(splitHangul('a')).toEqual([])
  expect(keys('안녕하십니까')).toBe('dkssudgktlqslRk')
  expect(keys('의예얘')).toBe('dmldPdO')
})

test('every syllable is built up again from its letters, and each letter has a key', () => {
  for (let code = 0xac00; code <= 0xd7a3; code++) {
    const syllable = String.fromCharCode(code)
    const letters = splitHangul(syllable)
    if (joinHangul(letters) !== syllable || letters.some((letter) => !keyOfHangul(letter))) throw new Error(syllable)
  }
})

test('a key is read by its place, whatever the keyboard', () => {
  expect(readHangulKey({ code: 'KeyR', shiftKey: false })).toBe('ㄱ')
  expect(readHangulKey({ code: 'KeyR', shiftKey: true })).toBe('ㄲ')
  // Shift changes nothing on the other keys.
  expect(readHangulKey({ code: 'KeyA', shiftKey: true })).toBe('ㅁ')
  expect(readHangulKey({ code: 'Digit1', shiftKey: false })).toBeUndefined()
})

test('every word of the Korean dictionaries can be typed', () => {
  for (let volume = 1; volume <= 6; volume++) {
    const words: { name: string }[] = JSON.parse(fs.readFileSync(`public/dicts/YonseiKorean${volume}.json`, 'utf-8'))
    for (const { name } of words) {
      let open = NO_OPEN_KEYS
      for (const char of name) {
        const letters = splitHangul(char)
        for (const letter of letters.length > 0 ? letters : [char]) {
          const reading = readLetterKey(char, letter, open, true)
          open = reading.open
          if (reading.kind === 'other') throw new Error(`${name}: ${letter}`)
        }
        if (open.typed.length > 0) throw new Error(name)
      }
    }
  }
})
