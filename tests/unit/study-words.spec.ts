import { analyse, isTechText } from '../../src/pages/Articles/study/analyse'
import { orderMeanings } from '../../src/pages/Articles/study/meanings'
import { parseText } from '../../src/pages/Articles/study/parseText'
import { resolve } from '../../src/pages/Articles/study/resolve'
import { splitSections } from '../../src/pages/Articles/study/split'
import { WordIndex } from '../../src/pages/Articles/study/wordIndex'
import { expect, test } from '@playwright/test'
import { createRequire } from 'node:module'

const { index: file, parts } = createRequire(__filename)('../../scripts/studyWords.js').collectStudyWords() as {
  index: ConstructorParameters<typeof WordIndex>[0]
  parts: Map<string, Record<string, [string | 0, string, string, string | 0, string?]>>
}
const index = new WordIndex(file)
const CET4 = 2

// Reading all dictionaries takes some seconds, which every worker would need.
test.describe.configure({ mode: 'serial' })

/** The words of a text that are chosen for someone who knows those of CET-4. */
function pick(text: string, level = CET4) {
  const { items } = analyse(index, parseText(text).lines)
  return Array.from(items.values())
    .filter((item) => item.level > level)
    .map(({ key }) => key)
}

test.describe('the word that belongs to what is written', () => {
  const words: [string, string | undefined][] = [
    ['ran', 'run'],
    ['stopped', 'stop'],
    ['hoping', 'hope'],
    ['studies', 'study'],
    ['lying', 'lie'],
    ['bigger', 'big'],
    ['happiest', 'happy'],
    ["Gatsby's", undefined],
    ['violated', 'violate'],
    ['plagiaristic', undefined],
    // It means something else than the word in it.
    ['unsought', undefined],
  ]
  for (const [written, key] of words) test(written, () => expect(resolve(index, written)?.key).toBe(key))

  test('is as easy as the word that it is made of', () => {
    expect(resolve(index, 'carefully')?.level).toBeLessThanOrEqual(1)
    expect(resolve(index, 'interested')?.level).toBe(0)
    expect(resolve(index, 'plagiarize')?.level).toBeGreaterThan(CET4)
    expect(resolve(index, "wouldn't")?.level).toBe(0)
  })
})

test.describe('the words that are chosen', () => {
  test('are the difficult ones, and no names', () => {
    const text =
      'In college I was unjustly accused of being a politician, because I was privy to the secret griefs of wild, unknown men. ' +
      'Daisy was my cousin, and I had known Tom in college. Tom and Daisy went to Louisville. NASA was there.'
    const picked = pick(text)
    expect(picked).toEqual(expect.arrayContaining(['privy']))
    for (const name of ['daisy', 'tom', 'louisville', 'nasa', 'college', 'secret', 'cousin']) expect(picked).not.toContain(name)
  })

  test('are fewer for someone who knows more', () => {
    const text = 'The government violated its own pledge to mitigate the ecological consequences of extraction, and nobody was astonished.'
    const counts = [0, 1, 2, 3, 4].map((level) => pick(text, level).length)
    expect(counts).toEqual([...counts].sort((a, b) => b - a))
    expect(counts[0]).toBeGreaterThan(counts[4])
  })

  test('leave out what belongs to the code', () => {
    const text =
      'The keyword mut makes a variable mutable in Rust. Here is an example:\n\nlet mut s = String::from("hello");\ns.push_str(", world!");\n\nThe value of s can be changed.'
    const picked = pick(text)
    expect(picked).not.toContain('mut')
    expect(picked).not.toContain('str')
  })
})

test('a text about programming is one', () => {
  expect(isTechText(parseText('The compiler checks each variable at runtime, and developers push to GitHub.').lines)).toBe(true)
  expect(isTechText(parseText('The bug sat on a leaf in the garden, and the children looked at it.').lines)).toBe(false)
})

test('the meaning that fits the sentence comes first', () => {
  const rows = ['n. 记录', 'v. 记下']
  const line = 'They record a song.'
  expect(orderMeanings(rows, line, { at: 5, text: 'record' })[0]).toBe('v. 记下')
  expect(orderMeanings(rows, 'It is the record of the year.', { at: 10, text: 'record' })[0]).toBe('n. 记录')
  const verbs = ['vi. 商谈', 'vt. 授予']
  expect(orderMeanings(verbs, 'They conferred the title on him.', { at: 5, text: 'conferred' })[0]).toBe('vt. 授予')
})

test('every word has its meaning in the file that the index names', () => {
  const words = file.words.split(' ')
  expect(words.length * 2).toBe(file.codes.length)
  expect(words.filter((word) => !parts.get(index.getPart(word) ?? '')?.[word]?.[1])).toEqual([])
})

test.describe('a pasted text', () => {
  test('keeps its code as it is, beside a text that can be typed', () => {
    const { lines } = parseText(
      'This is how it works in this language:\n\nfn main() {\n    let s = "héllo → x";\n\n    // 你好\n}\n\nIt prints a word.',
    )
    expect(lines.map(({ code }) => code)).toEqual([undefined, 'fn main() {', '    let s = "héllo → x";\n', '    // 你好', '}', undefined])
    expect(lines.map(({ text }) => text)).toEqual([
      'This is how it works in this language:',
      'fn main() {',
      'let s = "h llo x";',
      '//',
      '}',
      'It prints a word.',
    ])
    expect(lines.every(({ text }) => text.trim() !== '')).toBe(true)
  })

  test('has no recommendations at its end', () => {
    const body = Array.from({ length: 12 }, (_, i) => `The village number ${i} is far away from the river and the road.`).join('\n\n')
    const { lines, cutCount } = parseText(`${body}\n\nRelated articles\n\nTen things to know about mines`)
    expect(lines).toHaveLength(12)
    expect(cutCount).toBe(8)
    // The same words in the middle of a text are part of it.
    expect(parseText(`Categories\n\n${body}`).cutCount).toBe(0)
  })

  test('keeps the dash where a long sentence is divided', () => {
    const text =
      'Only Gatsby, the man who gives his name to this book, was exempt from my reaction and from all that came after it—Gatsby, who represented everything for which I have an unaffected scorn and a deep dislike.'
    const { lines } = parseText(text)
    expect(lines.map(({ text }) => text).join(' ')).toContain('after it - Gatsby')
  })

  test('has its headings on their own', () => {
    const { lines } = parseText(
      'What Is Ownership?\nOwnership is a set of rules that govern how a program manages memory.\nMemory and Allocation\nIn the case of a string literal, we know the contents at compile time.',
    )
    expect(lines.map(({ text }) => text)).toContain('Memory and Allocation')
  })

  test('without English is nothing', () => {
    expect(parseText('只有中文。').lines).toEqual([])
    expect(parseText('let a = 1;\nlet b = 2;').lines).toEqual([])
  })
})

test.describe('the sections of a long text', () => {
  const lines = Array.from({ length: 60 }, (_, index) => ({
    text: 'ten words are in every one of these short sentences',
    paragraph: Math.floor(index / 4),
  }))

  test('have about a dozen new words each, and begin with a paragraph', () => {
    const wordLines = lines.map((_, index) => index)
    const starts = splitSections(lines, wordLines)
    expect(starts[0]).toBe(0)
    expect(starts.length).toBeGreaterThan(2)
    starts.forEach((start, index) => {
      expect(start % 4).toBe(0)
      expect((starts[index + 1] ?? lines.length) - start).toBeLessThanOrEqual(18)
    })
  })

  test('are one when the text is short', () => {
    expect(splitSections(lines.slice(0, 8), [1, 2, 3])).toEqual([0])
  })
})
