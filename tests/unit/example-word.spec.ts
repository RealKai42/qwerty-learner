import { splitAtWord } from '../../src/utils/exampleWord'
import { expect, test } from '@playwright/test'

const wordsOf = (sentence: string, form: string) =>
  splitAtWord(sentence, form)
    .filter(({ isWord }) => isWord)
    .map(({ text }) => text)
const textOf = (sentence: string, form: string) =>
  splitAtWord(sentence, form)
    .map(({ text }) => text)
    .join('')

test.describe('the word of an example sentence', () => {
  const sentences: [string, string, string, string[]][] = [
    ['a whole word', 'The cat sat on the mat.', 'cat', ['cat']],
    ['not part of a longer word', 'She put the cat in the category.', 'cat', ['cat']],
    ['whatever its case', 'Cats like fish, and cats sleep a lot.', 'cats', ['Cats', 'cats']],
    ['a word with a hyphen', 'He is a well-known writer.', 'well-known', ['well-known']],
    ['not one half of a word with a hyphen', 'He is a well-known writer.', 'well', []],
    ['a word with an apostrophe', "The train will arrive at ten o'clock.", "o'clock", ["o'clock"]],
    ['a short form at the start', "Let's drink coffee while we talk.", "let's", ["Let's"]],
    ['a short form is not found in a longer one', "They can't see why he can.", "can't", ["can't"]],
    ['an abbreviation with periods', 'I wake up at 7 a.m. every day.', 'a.m.', ['a.m.']],
    ['an abbreviation that ends the sentence', 'The bank is closed on Sun.', 'sun.', ['Sun.']],
    ['an abbreviation is not found inside a word', 'Mr. Jones met Mrs. Jones.', 'mr.', ['Mr.']],
    ['a title before a name', 'Dr. Smith told me to rest.', 'dr.', ['Dr.']],
    ['a word that the sentence does not have', 'The cat sat on the mat.', "dog's", []],
  ]
  for (const [name, sentence, form, words] of sentences) {
    test(name, () => {
      expect(wordsOf(sentence, form)).toEqual(words)
      expect(textOf(sentence, form)).toBe(sentence)
    })
  }
})
