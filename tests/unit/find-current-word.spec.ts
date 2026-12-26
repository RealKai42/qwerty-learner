import { findCurrentWord } from '../../src/pages/WordBook/findCurrentWord'
import type { Word } from '../../src/typings'
import { expect, test } from '@playwright/test'

const word = (name: string, trans: string[], notation?: string): Word => ({ name, trans, usphone: '', ukphone: '', notation })
const saved = word('Jack', ['千斤顶'], '')

test.describe('the word that a saved one is in its dictionary now', () => {
  test('has the corrected meaning', () => {
    const current = word('Jack', ['n. 杰克（男子名）'])
    expect(findCurrentWord(saved, [word('Jane', ['n. 简']), current])).toBe(current)
  })

  test('is not there any more', () => {
    expect(findCurrentWord(saved, [word('jack', ['n. 千斤顶'])])).toBeUndefined()
  })

  test('has no meaning any more, because the user has cleared it', () => {
    const cleared = word('Jack', [])
    expect(findCurrentWord(saved, [cleared])).toBe(cleared)
  })

  test('is there twice, once with the saved meaning', () => {
    const same = word('Jack', ['千斤顶'])
    expect(findCurrentWord(saved, [word('Jack', ['n. 杰克']), same])).toBe(same)
  })

  test('is there twice with other meanings, and nothing tells which one it is', () => {
    expect(findCurrentWord(saved, [word('Jack', ['n. 杰克']), word('Jack', ['n. 插座'])])).toBeUndefined()
  })

  test('is there twice with one new meaning', () => {
    const first = word('Jack', ['n. 杰克'])
    expect(findCurrentWord(saved, [first, word('Jack', ['n. 杰克'])])).toBe(first)
  })

  test('is told apart from its homophone in romaji', () => {
    const nose = word('hana', ['鼻子'], '鼻')
    expect(findCurrentWord(word('hana', ['鼻'], '鼻'), [word('hana', ['花'], '花'), nose])).toBe(nose)
  })
})
