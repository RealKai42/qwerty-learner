import { analyse, isTechText } from '../../src/pages/Articles/study/analyse'
import { orderMeanings } from '../../src/pages/Articles/study/meanings'
import { findMenuLines, isPageRow, withoutPageRows } from '../../src/pages/Articles/study/pageRows'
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
    .filter((item) => item.level > level && !item.isAside)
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
    // "slat" makes "slatted".
    ['slated', 'slate'],
    ['naïve', 'naive'],
    ['smelt', 'smelt'],
    ['rung', 'rung'],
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
  expect(orderMeanings(rows, 'Machines record in the night.', { at: 9, text: 'record' })[0]).toBe('v. 记下')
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

test.describe('a page that was pasted as a whole', () => {
  const PAGE = [
    ...['Skip to main content', 'Home', 'News', 'Science', 'Subscribe', ''],
    ...['A frozen world may be hiding next door', 'By Laura Whitfield', 'January 28, 2026 · 5 min read', ''],
    ...['Credit: Observatory handout', ''],
    'Astronomers who looked through a trove of old telescope data have found a rocky planet that is a bit larger than Earth.',
    '',
    'The planet circles a star that is slightly cooler than our sun, and it takes almost a whole year to come around.',
    '',
    'Nobody knows yet whether there is any water on it, because the surface is probably much colder than the one of Mars.',
  ].join('\n')

  test('has the name of its article, not of its menu', () => {
    const { lines } = parseText(PAGE)
    expect(withoutPageRows(lines)[0].text).toBe('A frozen world may be hiding next door')
    // The author is not in the same paragraph.
    expect(lines.find(({ text }) => text.startsWith('By Laura'))?.paragraph).not.toBe(withoutPageRows(lines)[0].paragraph)
    expect(findMenuLines(lines).map((line) => lines[line].text)).toContain('Skip to main content')
  })

  test('keeps its title and the line under it, whatever is between them and the text', () => {
    const body = PAGE.split('\n\n').slice(-3).join('\n\n')
    const top = ['Open in app', 'Sign up', 'Sign in', 'Search', '', 'This article is more than 2 months old', '']
    const title = ['The Quiet Joy of Fixing Things Yourself', '', 'What a leaky faucet taught me about patience', '']
    const author = ['Hannah Brooks', 'Follow', '6 min read', 'Nov 14, 2026', 'Listen', 'Share', '']
    const { lines } = parseText([...top, ...title, ...author, body].join('\n'))
    const menu = findMenuLines(lines)
    const left = lines.filter((_, index) => !menu.includes(index)).map(({ text }) => text)
    expect(left.slice(0, 2)).toEqual(['The Quiet Joy of Fixing Things Yourself', 'What a leaky faucet taught me about patience'])
    expect(left[2]).toMatch(/^Astronomers/)
    expect(withoutPageRows(lines)[0].text).toBe('The Quiet Joy of Fixing Things Yourself')
  })

  test('has no new words in the rows about its author', () => {
    const picked = pick(PAGE)
    expect(picked).toContain('trove')
    for (const word of ['min', 'handout', 'whitfield']) expect(picked).not.toContain(word)
  })

  test('still has the words of these rows for whoever wants one', () => {
    const { tokens, items } = analyse(index, parseText('Credit: Observatory handout\n\nWe saw a crag.').lines)
    expect(tokens[0].length).toBe(3)
    expect(items.get('handout')?.isAside).toBe(true)
    expect(items.get('crag')?.isAside).toBe(false)
  })

  test('keeps the sentences that only look like such a row', () => {
    for (const text of [
      'By the time we arrived, the torrent had subsided.',
      'Source code is plaintext.',
      'By moonlight the crag looked gaunt.',
      'Published in 1984, the luxuriant novel shocked readers everywhere.',
      'October 29, 1929 marked the sudden torrent of sales.',
      'It was a 5-minute read about a crag.',
      'Picture: the crag was gaunt.',
    ])
      expect(isPageRow(text), text).toBe(false)
    for (const text of [
      'by O. Henry',
      'Written by Jane Doe and John Smith',
      'Photo: Jane Doe/AP',
      '12-minute read',
      'January 28, 2026 5 min read',
      'Jane Doe · 5 min read',
      'By Jane Doe, October 3, 2020 at 9:30 am ET',
      'Published on 3 October 2020',
      'Updated March 3, 2025',
      'Thu 15 Oct 2026 07.00 BST',
    ])
      expect(isPageRow(text), text).toBe(true)
  })
})

test('plain English is no code', () => {
  const texts = [
    '  "I don\'t know," she said; it was late and the rain had not stopped.\n  He looked at the ledger; nothing in it made sense to him.',
    'Please do this today:\n1. Check the budget (see Table 2);\n2. Review the plan (see page 4);\n3. Send it.',
    'He wanted to\nreturn to the town (the old one); but nobody\nlet him go (they were afraid);',
  ]
  for (const text of texts) expect(parseText(text).lines.filter(({ code }) => code !== undefined)).toEqual([])
  const { lines } = parseText('It looks like this:\n\nuse std::io;\nlet x = 5;\nreturn x;\n\nThat is all.')
  expect(lines.flatMap(({ code }) => code ?? []).map((code) => code.trim())).toEqual(['use std::io;', 'let x = 5;', 'return x;'])
})

test('code is found without the signs that only some languages have', () => {
  const codes = [
    'def fetch_user(user_id, timeout):\n    return get_user(user_id)',
    'def main():\n    # the first one\n    if not user:\n        raise ValueError("There is no user with this name")',
    'import os\nfrom app.models import User, Group\nuser = get_user(3)',
    'import React from \'react\';\nawait fetch(url);\nres.status(200).send(data);\nconst message = "Welcome to the new website";',
  ]
  for (const code of codes) {
    const { lines } = parseText(`This is how it works here:\n\n${code}\n\nThat is all there is.`)
    expect(lines.flatMap(({ code }) => (code === undefined ? [] : code.trim()))).toEqual(code.split('\n').map((row) => row.trim()))
  }
  const text =
    'let it be known to all of them.\nfrom here to there (and back);\nreturn to me.\nfor the last time:\nIf you can, import cars from Japan.'
  expect(parseText(text).lines.filter(({ code }) => code !== undefined)).toEqual([])
})

test('a plural whose word has only the meaning of its adjective', () => {
  expect(resolve(index, 'currents')?.key).toBe('current')
  expect(resolve(index, 'innocents')?.key).toBe('innocent')
})

test('words with an accent, in capital letters or beside an initial', () => {
  expect(pick('It was naïve, a cliché behind the façade.')).toEqual(['naive', 'cliche', 'facade'])
  expect(pick('THE HEDGEHOG WAS TANTALIZING THE SKEPTICS. NASA SAID SO.')).toEqual(['hedgehog', 'tantalizing', 'skeptic'])
  expect(pick('It was written by H. W. Fowler. Daisy was there.')).toEqual([])
})
