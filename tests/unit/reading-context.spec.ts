import {
  boldNthOccurrence,
  buildReadingContext,
  countOccurrencesBefore,
  escapeStars,
  findTextMatches,
  flattenSentences,
  locateWord,
  splitParagraphs,
  splitSentenceRanges,
} from '../../src/core/reading'
import { expect, test } from '@playwright/test'

test.describe('阅读模式内核', () => {
  test('分段：空行分段，段内换行保留', () => {
    expect(splitParagraphs('A\n\nB\nC\n\n\nD')).toEqual(['A', 'B\nC', 'D'])
    expect(splitParagraphs('  \n\n  ')).toEqual([])
  })

  test('句子切分：保留标点与偏移', () => {
    const ranges = splitSentenceRanges('One. Two! Three?')
    expect(ranges.map((range) => range.text)).toEqual(['One.', 'Two!', 'Three?'])
    expect(ranges.map((range) => range.start)).toEqual([0, 5, 10])
  })

  test('连续分隔符归到同一句', () => {
    expect(splitSentenceRanges('Really?! Yes...').map((range) => range.text)).toEqual(['Really?!', 'Yes...'])
  })

  test('换行也是句子边界', () => {
    expect(splitSentenceRanges('line one\nline two.').map((range) => range.text)).toEqual(['line one', 'line two.'])
  })

  test('拍平后带段落/句子下标', () => {
    const flat = flattenSentences(['A. B.', 'C.'])
    expect(flat.map((sentence) => [sentence.paragraphIndex, sentence.sentenceIndex, sentence.text])).toEqual([
      [0, 0, 'A.'],
      [0, 1, 'B.'],
      [1, 0, 'C.'],
    ])
  })

  test('上下文窗口包含前后句', () => {
    const context = buildReadingContext(['First. Second. Third. Fourth.'], {
      paragraphIndex: 0,
      sentenceIndex: 2,
      word: 'Third',
      occurrence: 0,
    })
    expect(context?.source).toBe(['**Third**.', '', '```txt', 'First.', 'Second.', 'Third.', 'Fourth.', '```'].join('\n'))
    expect(context?.targetSource).toBe('**Third**.')
    expect(context?.contextSource).toBe(['First.', 'Second.', 'Third.', 'Fourth.'].join('\n'))
    expect(context?.window.map((sentence) => sentence.text)).toEqual(['First.', 'Second.', 'Third.', 'Fourth.'])
  })

  test('超过 600 字时只保留放得下的句子', () => {
    const sentence = 'A'.repeat(199) + '.'
    const paragraphs = [[sentence, sentence, sentence, sentence, sentence].join(' ')]
    const context = buildReadingContext(paragraphs, {
      paragraphIndex: 0,
      sentenceIndex: 2,
      word: 'A',
      occurrence: 0,
    })
    expect(context).not.toBeNull()
    expect(context?.totalChars).toBeLessThanOrEqual(600)
    expect(context?.window.length).toBeLessThan(5)
  })

  test('单句超长时只保留当前句', () => {
    const huge = 'A'.repeat(700) + '.'
    const context = buildReadingContext(['tiny. ' + huge], {
      paragraphIndex: 0,
      sentenceIndex: 1,
      word: 'A',
      occurrence: 0,
    })
    expect(context?.window.map((sentence) => sentence.text)).toEqual([huge])
  })

  test('只加粗第 n 次出现，并转义星号', () => {
    expect(boldNthOccurrence('the cat and the dog', 'the', 1)).toBe('the cat and **the** dog')
    expect(boldNthOccurrence('a*b. c', 'c', 0)).toBe('a∗b. **c**')
    expect(escapeStars('a*b')).toBe('a∗b')
  })

  test('点击位置之前出现过几次', () => {
    expect(countOccurrencesBefore('the cat and the dog', 'the', 0)).toBe(0)
    expect(countOccurrencesBefore('the cat and the dog', 'the', 12)).toBe(1)
    expect(countOccurrencesBefore('the cat and the dog', 'cat', 6)).toBe(0)
  })
  test('点击位置定位句子与出现次序', () => {
    const paragraph = 'the cat and the dog. Another one.'
    expect(locateWord(paragraph, 12, 'the')).toEqual({ sentenceIndex: 0, occurrence: 1, sentenceStart: 0 })
    expect(locateWord(paragraph, 4, 'cat')).toEqual({ sentenceIndex: 0, occurrence: 0, sentenceStart: 0 })
    expect(locateWord(paragraph, 21, 'Another')).toEqual({ sentenceIndex: 1, occurrence: 0, sentenceStart: 21 })
    expect(locateWord(paragraph, 999, 'Another')).toBeNull()
  })
  test('全文搜索：大小写不敏感、支持短语与子串', () => {
    expect(findTextMatches('The quick brown fox.', 'quick brown')).toEqual([{ start: 4, end: 15 }])
    expect(findTextMatches('The quick brown fox.', 'THE')).toEqual([{ start: 0, end: 3 }])
    expect(findTextMatches('The quick brown fox.', 'fox.')).toEqual([{ start: 16, end: 20 }])
    expect(findTextMatches('aaaa', 'aa')).toEqual([
      { start: 0, end: 2 },
      { start: 2, end: 4 },
    ])
    expect(findTextMatches('abc', '')).toEqual([])
    expect(findTextMatches('abc', '   ')).toEqual([])
    expect(findTextMatches('abc', 'zzz')).toEqual([])
  })
})
