import { canBeExtraLetter, noteWordEnd, takeExtraLetter } from '../../src/pages/Typing/extraLetters'
import type { Word } from '../../src/typings'
import { expect, test } from '@playwright/test'

const toWord = (name: string): Word => ({ name, trans: [], usphone: '', ukphone: '' })
const CAT = toWord('cat')
const DOG = toWord('dog')

/** The page has shown the end of the word at this moment. */
function endAt(time: number) {
  const { now } = performance
  performance.now = () => time
  noteWordEnd(CAT)
  performance.now = now
}

test('a letter that comes half a second after the end of a word belongs to the next one', () => {
  endAt(1000)
  expect(canBeExtraLetter(DOG, 1499)).toBe(true)
  expect(canBeExtraLetter(DOG, 1500)).toBe(false)
})

test('nobody types the next word before it is on show, however long the page was busy', () => {
  // The last letter went down at 1000, and the page came to it at 1700.
  endAt(1700)
  expect(canBeExtraLetter(DOG, 1100)).toBe(true)
  expect(canBeExtraLetter(DOG, 1650)).toBe(true)
  // The next word has been there for a fifth of a second. That is too short to read it and to press a key.
  expect(canBeExtraLetter(DOG, 1900)).toBe(true)
  expect(canBeExtraLetter(DOG, 2200)).toBe(false)
})

test('only three letters are extra, and none when the same word comes again', () => {
  endAt(1000)
  expect(canBeExtraLetter(CAT, 1100)).toBe(false)
  expect([1100, 1110, 1120, 1130].map((time) => takeExtraLetter(DOG, time))).toEqual([true, true, true, false])
})
