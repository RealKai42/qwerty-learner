import { hasMeaning, listChapters, matchTexts } from '../../scripts/chapterTexts'
import { expect, test } from '@playwright/test'

const letters = 'abcdefghijklmnopqrst'.split('')
const words = (names: string[], trans = (name: string) => `n. 意思${name}甲`) => names.map((name) => ({ name, trans: [trans(name)] }))
const text = (id: string, names: string[], meaning = '意思') => ({
  id,
  title: id,
  titleZh: id,
  words: Object.fromEntries(names.map((name) => [name, meaning])),
  text: [],
})
const chapter = words(letters)

test('a meaning is found however the dictionary puts it', () => {
  expect(hasMeaning(['n. 豌豆', 'adj. 绿色的'], '豌豆')).toBe(true)
  expect(hasMeaning(['v. 继续；进行'], '继续进行')).toBe(true)
  expect(hasMeaning('n. 收据', '收据')).toBe(true)
})

test('another meaning of the same word does not count', () => {
  expect(hasMeaning(['n. 银行'], '河岸')).toBe(false)
  expect(hasMeaning(['adj. 微小的'], '分钟')).toBe(false)
  // One Chinese character in common says nothing about a longer meaning.
  expect(hasMeaning(['n. 大学'], '大声地')).toBe(false)
  expect(hasMeaning([], '分钟')).toBe(false)
})

test('a chapter gets a text with half of its words, and none with fewer', () => {
  const half = matchTexts([text('half', letters.slice(0, 10))], [chapter])
  expect(half[0]).toEqual({ id: 'half', title: 'half', titleZh: 'half', words: letters.slice(0, 10) })
  expect(matchTexts([text('less', letters.slice(0, 9))], [chapter])).toEqual({})
})

test('the text with the most words is taken, wherever it is in the list', () => {
  const texts = [text('ten', letters.slice(0, 10)), text('twelve', letters.slice(0, 12)), text('eleven', letters.slice(0, 11))]
  expect(matchTexts(texts, [chapter])[0].id).toBe('twelve')
  expect(matchTexts([...texts].reverse(), [chapter])[0].id).toBe('twelve')
})

test('a word counts once, in capitals too, and only with the meaning of the text', () => {
  const doubled = [...words(letters.slice(0, 9)), ...words(letters.slice(0, 1)), ...words(letters.slice(10))]
  expect(matchTexts([text('nine', letters.slice(0, 9))], [doubled])).toEqual({})
  const capitals = words(letters.map((letter) => letter.toUpperCase()))
  expect(matchTexts([text('ten', letters.slice(0, 10))], [capitals])[0].words).toEqual(letters.slice(0, 10))
  expect(matchTexts([text('ten', letters.slice(0, 10), '别处')], [chapter])).toEqual({})
})

test('a chapter of a few words has no text, and a text can be for several chapters', () => {
  const found = matchTexts([text('ten', letters.slice(0, 10))], [words(letters.slice(0, 9)), chapter, words(letters.slice(0, 10)), chapter])
  expect(Object.keys(found)).toEqual(['1', '2', '3'])
})

test('chapters are cut at 20 words, and a unit of a textbook starts a new one', () => {
  const all = Array.from({ length: 50 }, (_, index) => ({ name: `w${index}`, trans: [] }))
  const starts = (dictionary: { chapterLengths?: number[] }) => listChapters(dictionary, all).map((words) => [words[0].name, words.length])
  expect(starts({})).toEqual([
    ['w0', 20],
    ['w20', 20],
    ['w40', 10],
  ])
  expect(starts({ chapterLengths: [25, 25] })).toEqual([
    ['w0', 20],
    ['w20', 5],
    ['w25', 20],
    ['w45', 5],
  ])
})
