import { codeBlockRanges, codeParagraphIndexes, hasPhraseBlock, stripFencedCodeBlocks } from '../../src/core/markdown/fences'
import { expect, test } from '@playwright/test'

test('识别反引号与波浪号围栏', () => {
  const source = ['before', '```js', 'const x = 1', '```', 'middle', '~~~', 'raw', '~~~', 'after'].join('\n')
  expect(codeBlockRanges(source).map((range) => range.info)).toEqual(['js', ''])
  expect(stripFencedCodeBlocks(source)).toBe('before\n \nmiddle\n \nafter')
})

test('未闭合围栏延伸到末尾', () => {
  const ranges = codeBlockRanges('before\n```js\nconst x = 1')
  expect(ranges).toHaveLength(1)
  expect(ranges[0].end).toBe('before\n```js\nconst x = 1'.length)
})

test('只识别 @phrase 围栏', () => {
  expect(hasPhraseBlock('```@phrase\naccount for\n```')).toBe(true)
  expect(hasPhraseBlock('```phrase\naccount for\n```')).toBe(true)
  expect(hasPhraseBlock('```js\naccount for\n```')).toBe(false)
})

test('阅读段落标记只标记围栏所在段落', () => {
  expect(codeParagraphIndexes(['Before', '```js\nconst x = 1\n```', 'After'])).toEqual(new Set([1]))
  expect(codeParagraphIndexes(['Before', 'No code', 'After'])).toEqual(new Set())
})
