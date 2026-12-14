import { buildOverwritePrompt, parseOverwriteInput } from '../../src/utils/import/list-overwrite'
import { expect, test } from '@playwright/test'

test.describe('parseOverwriteInput', () => {
  test('解析列表导出的 JSON', () => {
    const result = parseOverwriteInput(
      JSON.stringify({
        name: 'list',
        items: [{ word: 'quick', content: '**quick**', kind: 'word', data: { name: 'quick', trans: ['快'], usphone: '', ukphone: '' } }],
      }),
    )
    expect(result.error).toBeUndefined()
    expect(result.entries).toHaveLength(1)
    expect(result.entries[0].word).toBe('quick')
    expect(result.entries[0].data?.trans).toEqual(['快'])
  })

  test('解析 Markdown 单元', () => {
    const result = parseOverwriteInput('The **quick** **fox** jumps.\n// 敏捷的狐狸。@fox:狐狸;')
    expect(result.error).toBeUndefined()
    expect(result.entries).toHaveLength(1)
    expect(result.entries[0].word).toBe('quick · fox')
    expect(result.entries[0].kind).toBe('markdown')
    expect(result.entries[0].markdown?.translation).toBe('敏捷的狐狸。')
    expect(result.entries[0].markdown?.redirects.fox).toBe('狐狸')
  })

  test('空内容与非法 JSON 返回错误', () => {
    expect(parseOverwriteInput('   ').error).toBeTruthy()
    expect(parseOverwriteInput('{"items": "nope"}').error).toBeTruthy()
  })
})

test('AI 提示词包含覆盖追加所需规则', () => {
  const prompt = buildOverwritePrompt('CET4')
  expect(prompt).toContain('目标列表：CET4')
  expect(prompt).toContain('**单词**')
  expect(prompt).toContain('// 开头写中文译文')
  expect(prompt).toContain('@单词:释义;')
  expect(prompt).toContain('---')
  expect(prompt).toContain('@tipa')
})
