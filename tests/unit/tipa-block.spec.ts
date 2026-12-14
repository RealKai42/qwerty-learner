import { extractPracticeWords, parseUnitTranslation, placeholderOf } from '../../src/utils/markdown/parser'
import { expect, test } from '@playwright/test'

test.describe('@tipa 代码块', () => {
  test('每行一个 token，忽略空行与 # 注释，渲染源保留代码块', () => {
    const source = ['```@tipa', '\\:t', '', '\\*j', '# 注释', '```', '// 卷舌、硬腭'].join('\n')
    const { words, renderSource } = extractPracticeWords(source)
    expect(words).toEqual(['\\:t', '\\*j'])
    expect(renderSource).toContain('```@tipa')
    expect(renderSource).not.toContain(placeholderOf(0))
  })

  test('普通代码块不产生 token', () => {
    const { words } = extractPracticeWords('```js\n**not-a-word**\n```')
    expect(words).toEqual([])
  })

  test('与正文加粗混用时占位符索引仍对应 words', () => {
    const source = ['```@tipa', '\\:t', '```', 'The **quick** fox.'].join('\n')
    const { words, renderSource } = extractPracticeWords(source)
    expect(words).toEqual(['\\:t', 'quick'])
    expect(renderSource).toContain(placeholderOf(1))
  })
})

test('单字母与任意非 # 行都作为 token', () => {
  const source = ['```@tipa', 'N', 'T', '# 注释', '', '\\textipa{kwɪk}', '```'].join('\n')
  const { words, tipaIndexes } = extractPracticeWords(source)
  expect(words).toEqual(['N', 'T', '\\textipa{kwɪk}'])
  expect(tipaIndexes).toEqual([0, 1, 2])
})
test('方括号包裹的 IPA 源：展示保留，练习去掉括号', () => {
  const source = ['```@tipa', '["pEnsl]', '[N]', '```'].join('\n')
  const { words, renderSource, tipaIndexes } = extractPracticeWords(source)
  expect(words).toEqual(['"pEnsl', 'N'])
  expect(tipaIndexes).toEqual([0, 1])
  expect(renderSource).toContain('["pEnsl]')
})

test.describe('@phrase 代码块', () => {
  test('短语代码块作为练习 token，例句不产生额外 token', () => {
    const source = ['```@phrase', 'account for', '```', '', 'The rise accounts for the change.', '// 说明变化。'].join('\n')
    const { words, renderSource, tipaIndexes } = extractPracticeWords(source)
    expect(words).toEqual(['account for'])
    expect(tipaIndexes).toEqual([])
    expect(renderSource).not.toContain('```@phrase')
  })

  test('与普通加粗混用时短语在前', () => {
    const source = ['```@phrase', 'adapt to', '```', 'We **adapt to** change.'].join('\n')
    const { words } = extractPracticeWords(source)
    expect(words).toEqual(['adapt to', 'adapt to'])
  })
})

test('@phrase 单元支持尾部重定向释义', () => {
  const source = [
    '```@phrase',
    'account for',
    '```',
    '',
    'Prices account for the change.',
    '// 价格上涨说明变化。 @account for:解释；占;',
  ].join('\n')
  const parsed = parseUnitTranslation(source)
  expect(parsed.translation).toBe('价格上涨说明变化。')
  expect(parsed.redirects['account for']).toBe('解释；占')
})
