import { findByName, getPlainWord, getTextLang, getWrittenWord } from '../../src/utils/writtenWord'
import { expect, test } from '@playwright/test'

const word = (name: string, notation: string | undefined, ...trans: string[]) => ({ name, notation, trans, usphone: '', ukphone: '' })

test('a Japanese word is shown as it is written, with or without its readings', () => {
  const boy = word('otokonoko', '男(おとこ)の子(こ)', '男孩')
  expect(getWrittenWord(boy, 'romaji')).toBe('男(おとこ)の子(こ)')
  expect(getPlainWord(boy, 'romaji')).toBe('男の子')
  expect(getPlainWord(word('teepu', 'テープ'), 'romaji')).toBe('テープ')
  expect(getPlainWord(word('teepu', undefined), 'romaji')).toBe('teepu')
  // Other dictionaries can have a notation that is not another way to write the word.
  expect(getPlainWord(word('apple', '苹果'), 'en')).toBe('apple')
})

test('all words that share the romaji of a record are found', () => {
  const words = [
    word('hana', '花(はな)', '花'),
    word('ie', '家(いえ)', '家'),
    word('hana', '鼻(はな)', '鼻子', '嗅觉'),
    word('hana', '花(はな)', '花朵'),
  ]
  expect(findByName(words, 'hana')).toEqual({ word: words[0], notation: '花(はな) / 鼻(はな)', trans: ['花', '鼻子；嗅觉'] })
  expect(findByName(words, 'ie')).toEqual({ word: words[1], notation: '家(いえ)', trans: ['家'] })
  expect(findByName(words, 'neko')).toBeUndefined()
})

test('without a notation, the first of two words with one name counts', () => {
  const words = [word('lead', undefined, '带领'), word('lead', undefined, '铅')]
  expect(findByName(words, 'lead')).toEqual({ word: words[0], trans: ['带领'] })
})

test('the written word says its language, and code has none', () => {
  expect(getTextLang('romaji')).toBe('ja')
  expect(getTextLang('hapin')).toBe('kk')
  expect(getTextLang('de')).toBe('de')
  expect(getTextLang('code')).toBeUndefined()
})
