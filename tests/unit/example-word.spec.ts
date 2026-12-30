import { pickNote } from '../../scripts/examples'
import { findTypedWords, splitAtWord } from '../../src/utils/exampleWord'
import { expect, test } from '@playwright/test'
import { readFileSync } from 'fs'

const wordsOf = (sentence: string, form: string | string[]) =>
  splitAtWord(sentence, form)
    .filter(({ isWord }) => isWord)
    .map(({ text }) => text)
const textOf = (sentence: string, form: string | string[]) =>
  splitAtWord(sentence, form)
    .map(({ text }) => text)
    .join('')

test.describe('the word of an example sentence', () => {
  const sentences: [string, string, string | string[], string[]][] = [
    ['a whole word', 'The cat sat on the mat.', 'cat', ['cat']],
    ['a German word with an umlaut', 'Mein Zimmer ist größer als er denkt.', 'er', ['er']],
    ['a German verb that comes apart', 'Bitte tragen Sie Ihren Namen in die Liste ein.', ['tragen', 'ein'], ['tragen', 'ein']],
    ['a Korean word with its particle', '제 이름은 왕리예요.', '이름은', ['이름은']],
    ['not a part of a Korean word', '제 이름은 왕리예요.', '이름', []],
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
    ['a contiguous phrase', 'The team will carry out the migration tonight.', 'carry out', ['carry out']],
    ['an inflected phrase', 'We kept putting off the dentist visit until Monday.', 'putting off', ['putting off']],
    ['a split phrasal verb', "Don't put it off any longer.", ['put', 'off'], ['put', 'off']],
    ['a split collocation with object', 'I will keep you posted on her recovery.', ['keep', 'posted'], ['keep', 'posted']],
    ['an inflected split phrase', 'Her honest speech won the skeptical audience over.', ['won', 'over'], ['won', 'over']],
    ['a hyphenated phrase matches cleanly', 'Designers make a trade-off between speed and cost.', 'make a trade-off', ['make a trade-off']],
    [
      'a split phrase does not match inside a hyphenated compound',
      'It was a one-off issue, so we put the one-off check off until Monday.',
      ['put', 'off'],
      ['put', 'off'],
    ],
  ]
  for (const [name, sentence, form, words] of sentences) {
    test(name, () => {
      expect(wordsOf(sentence, form)).toEqual(words)
      expect(textOf(sentence, form)).toBe(sentence)
    })
  }

  test('a split phrase skips a hyphenated compound between its parts', () => {
    const parts = splitAtWord('We put the one-off check off until Monday.', ['put', 'off'])
    expect(parts.map(({ text, isWord }) => (isWord ? `[${text}]` : text)).join('')).toBe('We [put] the one-off check [off] until Monday.')
  })
})

test.describe('the words to hide while a sentence is typed', () => {
  const sentences: [string, string, string, string[]][] = [
    ['the word itself, without the punctuation', 'He said, "I like the cat."', 'cat', ['cat']],
    ['its possessive', "The Brigand's plan was to rob the bank.", 'brigand', ["brigand's"]],
    ['the word and its possessive', "The dog bit the other dog's tail.", 'dog', ['dog', "dog's"]],
    ['with a number before it', 'This lamp uses a 60-watt bulb.', 'watt', ['60-watt']],
    ['an abbreviation, up to its last letter', 'I wake up at 7 a.m. every day.', 'a.m.', ['a.m']],
    ['not a longer word', 'She is a well-known writer, and writes well.', 'well', ['well']],
  ]
  for (const [name, sentence, form, words] of sentences) {
    test(name, () => expect(findTypedWords(sentence, form)).toEqual(words))
  }

  test('no example sentence shows its word', () => {
    type Example = { en?: string; form?: string }
    const read = <T>(file: string): Record<string, T> => JSON.parse(readFileSync(file, 'utf-8'))
    const examples = [
      ...Object.entries(read<Example>('examples/en.json')),
      ...Object.entries(read<Example[]>('examples/other-meanings.json')).flatMap(([word, others]) =>
        others.map((other): [string, Example] => [word, other]),
      ),
    ]
    const shown = examples.filter(([word, { en, form = word.toLowerCase() }]) => {
      if (!en) return false
      const hidden = findTypedWords(en, form)
      const rest = en
        .toLowerCase()
        .split(' ')
        .filter((part) => !hidden.includes(part.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')))
      const letters = form.replace(/[^a-z0-9]+$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      return hidden.length === 0 || new RegExp(`(?<![a-z0-9])${letters}(?![a-z0-9])`).test(rest.join(' '))
    })
    expect(shown.map(([, { en }]) => en)).toEqual([])
  })

  test('every phrase example matches its inflected or split form cleanly', () => {
    type PhraseExample = { en: string; form?: string | string[]; other?: { en?: string; form?: string | string[] }[] }
    const phrases: Record<string, PhraseExample> = JSON.parse(readFileSync('examples/phrases.json', 'utf-8'))
    const entries: [string, string, string | string[]][] = []
    Object.entries(phrases).forEach(([phrase, item]) => {
      entries.push([phrase, item.en, item.form ?? phrase.toLowerCase()])
      item.other?.forEach((other) => {
        if (other.en) entries.push([phrase, other.en, other.form ?? phrase.toLowerCase()])
      })
    })
    const failures = entries.filter(([, en, form]) => {
      const parts = splitAtWord(en, form)
      const matched = parts.filter(({ isWord }) => isWord)
      const expected = Array.isArray(form) ? form.length : 1
      return matched.length < expected || parts.map(({ text }) => text).join('') !== en
    })
    expect(failures).toEqual([])
  })
})

test.describe('sense-specific study notes lookup', () => {
  test('uses other-meanings.json note when a sense override matches', () => {
    const notes = { turkey: { c: [['visit Turkey', '游览土耳其']], k: 'use', m: '国家名大写' } }
    const otherMeanings = {
      turkey: [
        {
          for: ['n. 火鸡'],
          en: 'We had roast turkey.',
          zh: '我们吃了烤火鸡。',
          c: [['roast turkey', '烤火鸡']],
          k: 'diff',
          m: '大写的 Turkey 指土耳其。',
        },
      ],
    }
    expect(pickNote(notes, otherMeanings, { name: 'turkey', trans: ['n. 火鸡'] })).toEqual({
      c: [['roast turkey', '烤火鸡']],
      k: 'diff',
      m: '大写的 Turkey 指土耳其。',
    })
  })

  test('returns undefined when a matched other-meanings entry specifies a none reason', () => {
    const notes = { turkey: { c: [['roast turkey', '烤火鸡']], k: 'use', m: '常见食物' } }
    const otherMeanings = { turkey: [{ for: ['n. 错误释义'], none: '原释义异常' }] }
    expect(pickNote(notes, otherMeanings, { name: 'turkey', trans: ['n. 错误释义'] })).toBeUndefined()
  })

  test('falls back to notes.json when a matched other-meanings entry has neither c/m nor none', () => {
    const notes = { margin: { c: [['profit margin', '利润率']], k: 'use', m: '复数 margins' } }
    const otherMeanings = { margin: [{ for: ['n. 余地'] }] }
    expect(pickNote(notes, otherMeanings, { name: 'margin', trans: ['n. 余地'] })).toEqual(notes.margin)
  })

  test('omits notes when notes.json gives a none reason', () => {
    const notes = { paris: { none: '专有名词' } }
    expect(pickNote(notes, {}, { name: 'Paris', trans: ['n. 巴黎'] })).toBeUndefined()
  })

  test('prefers exact-case note over lowercased fallback', () => {
    const notes = {
      may: { c: [['may well', '很可能']], k: 'use', m: '情态动词' },
      May: { c: [['in May', '在五月']], k: 'spell', m: '月份首字母大写' },
      china: { c: [['a china cup', '瓷杯']], k: 'diff', m: '小写指瓷器，大写指中国' },
      China: { c: [['in China', '在中国']], k: 'diff', m: '大写指中国，小写指瓷器' },
    }
    expect(pickNote(notes, {}, { name: 'May', trans: ['n. 五月'] })).toEqual({
      c: [['in May', '在五月']],
      k: 'spell',
      m: '月份首字母大写',
    })
    expect(pickNote(notes, {}, { name: 'may', trans: ['aux. 可能'] })).toEqual({
      c: [['may well', '很可能']],
      k: 'use',
      m: '情态动词',
    })
    expect(pickNote(notes, {}, { name: 'China', trans: ['n. 中国'] })).toEqual({
      c: [['in China', '在中国']],
      k: 'diff',
      m: '大写指中国，小写指瓷器',
    })
  })
})
