import { buildSinglePracticeWordSource } from '../../src/utils/markdown/parser'
import { expect, test } from '@playwright/test'

test.describe('buildSinglePracticeWordSource', () => {
  test('只保留目标词的加粗', () => {
    expect(buildSinglePracticeWordSource('A **one** B **two** C', 1)).toBe('A one B **two** C')
    expect(buildSinglePracticeWordSource('A **one** B **two** C', 0)).toBe('A **one** B two C')
  })

  test('代码块保持原样', () => {
    const source = '```\n**code**\n```\nA **word** B'
    expect(buildSinglePracticeWordSource(source, 0)).toBe('```\n**code**\n```\nA **word** B')
  })

  test('越界返回 null', () => {
    expect(buildSinglePracticeWordSource('A **one**', 3)).toBeNull()
  })
})
