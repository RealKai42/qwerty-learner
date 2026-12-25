import { collectArticleWords, collectWords } from '../../scripts/articleWords'
import type { ArticleWords } from '@/pages/Articles/pickArticles'
import { pickArticles } from '@/pages/Articles/pickArticles'
import { libraryArticles } from '@/resources/articles'
import { expect, test } from '@playwright/test'

const vocabulary = {
  basic: new Set(['the', 'was', 'be', 'have', 'fox', 'run']),
  first: new Set(['approach', 'orchard', 'meaning', 'mean', 'number', 'numb']),
  all: new Set(['approach', 'orchard', 'meaning', 'mean', 'number', 'numb', 'quoth']),
}
const collect = (...sentences: string[]) => collectWords(sentences, vocabulary)

test('the words of an article are those beyond the basic ones, each once', () => {
  expect(collect('The fox was running.', 'The orchard, the ORCHARD!')).toEqual([['orchard']])
  // The forms of one word are one word, shown as it is written first.
  expect(collect('the fox approaches', 'the fox approached the approach')).toEqual([['approaches', 'approach']])
})

test('a word that has its own entry is no form of another', () => {
  expect(collect('the meaning, the number')).toEqual([['meaning'], ['number']])
})

test('names are left out, and the first word of a sentence is not', () => {
  expect(collect('Orchard the Numb.', 'Quoth the fox', 'Ozymandias was the fox')).toEqual([['orchard'], ['quoth']])
  expect(collect("the orchard's, the ‘orchard’")).toEqual([["orchard's", 'orchard']])
})

const articles = [
  { id: 'a', kind: 'fable' },
  { id: 'b', kind: 'fable' },
  { id: 'c', kind: 'tech' },
  { id: 'd', kind: 'poem' },
  { id: 'e', kind: 'story' },
] as const
const known = (count: number): ArticleWords => Array.from({ length: count }, (_, i) => [`forms${i}`, `word${i}`])
const other = (count: number): ArticleWords => Array.from({ length: count }, (_, i) => [`other${i}`])
const practiced = new Set(Array.from({ length: 50 }, (_, i) => `word${i}`))
const pick = (wordsOf: Record<string, ArticleWords>, words: ReadonlySet<string> = practiced) =>
  pickArticles([...articles], wordsOf, words).map(({ id }) => id)

test('two practiced words are too few', () => {
  expect(pick({ a: known(2), c: known(3) })).toEqual(['c'])
  expect(pick({ a: known(9) }, new Set())).toEqual([])
  // An article that the file does not have.
  expect(pick({})).toEqual([])
})

test('more practiced words come first, and among as many, fewer others', () => {
  expect(pick({ a: known(5), c: known(9), d: known(7) })).toEqual(['c', 'd', 'a'])
  expect(pick({ a: [...known(5), ...other(20)], c: [...known(5), ...other(2)] })).toEqual(['c', 'a'])
})

test('there are three at most, each of another kind', () => {
  expect(pick({ a: known(9), b: known(8), c: known(7), d: known(6), e: known(5) })).toEqual(['a', 'c', 'd'])
})

test('a word counts as it is written too', () => {
  expect(pickArticles([...articles], { a: [['x', 'y'], ['z'], ['v', 'w']] }, new Set(['x', 'z', 'w']))).toEqual([
    { id: 'a', words: ['x', 'z', 'v'] },
  ])
})

test('the file has the words of every article, and only words that the text has', () => {
  const words: Record<string, ArticleWords> = collectArticleWords()
  expect(Object.keys(words)).toEqual(libraryArticles.map(({ id }) => id))
  expect(words.fox).toContainEqual(['orchard'])
  expect(words.fox).toContainEqual(['paces', 'pace'])
  expect(words.fox.flat()).not.toContain('grapes')
})
