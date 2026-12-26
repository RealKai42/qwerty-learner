import { chooseRandomLetters, isLetterHidden } from '@/pages/Typing/hiddenLetters'
import { expect, test } from '@playwright/test'

/** Always shows, and then hides the last letter of them. */
const showAll = () => 0.999

test('a random dictation always hides a letter', () => {
  expect(chooseRandomLetters('cancel', showAll)).toEqual([true, true, true, true, true, false])
  // Neither the space nor the sign counts as hidden.
  expect(chooseRandomLetters("o'clock", showAll).filter((isShown) => !isShown)).toHaveLength(1)
  expect(chooseRandomLetters('a -', showAll)).toEqual([false, true, true])
  expect(chooseRandomLetters('さくら', showAll)).toEqual([true, true, false])
  for (let i = 0; i < 500; i++) {
    const chosen = chooseRandomLetters('go on')
    expect('go on'.split('').some((letter, index) => letter !== ' ' && isLetterHidden('randomHide', letter, chosen[index]))).toBe(true)
  }
})

test('a choice that hides a letter stays as it is, and so does a text without letters', () => {
  const picks = [0.9, 0.1, 0.9]
  expect(chooseRandomLetters('cat', () => picks.shift() ?? 0)).toEqual([true, false, true])
  expect(chooseRandomLetters('24/7', showAll)).toEqual([true, true, true, true])
})
