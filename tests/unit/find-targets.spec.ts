import { findCore } from '../../src/pages/Sentence/SentenceTyper'
import { findTargets } from '../../src/pages/Sentence/findTargets'
import { expect, test } from '@playwright/test'

const find = (text: string, targets: string[]) => {
  const words = text.split(' ').map((word) => ({ characters: Array.from(word), ...findCore(Array.from(word)) }))
  return [...findTargets(words, targets)].map((index) => text.split(' ')[index])
}

test('a word is found without the punctuation around it, wherever it is', () => {
  expect(find('"Bell!" he said. The bell rang, not the bells.', ['bell'])).toEqual(['"Bell!"', 'bell'])
  expect(find('The bell rang.', [])).toEqual([])
})

test('all words of a phrase are found, but not those words anywhere else', () => {
  expect(find('"Look at me," he said, but we look out.', ['look at'])).toEqual(['"Look', 'at'])
  expect(find('They look, at last, happy.', ['look at'])).toEqual([])
  expect(find('We look', ['look at'])).toEqual([])
  expect(find('He likes hot pot.', ['hot pot', 'pot'])).toEqual(['hot', 'pot.'])
})
