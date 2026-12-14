import { isTipaToken, renderTipa } from '../../src/utils/tipa/render'
import { expect, test } from '@playwright/test'

test.describe('renderTipa', () => {
  test('单字母短输入', () => {
    expect(renderTipa('\\textipa{N}')).toBe('ŋ')
  })

  test('多字符短输入与最长匹配', () => {
    expect(renderTipa('\\textipa{\\:t}')).toBe('ʈ')
    expect(renderTipa('\\textipa{\\*j}')).toBe('ɟ')
    expect(renderTipa('\\textipa{T}')).toBe('θ')
  })

  test('嵌套花括号', () => {
    expect(renderTipa('\\textipa{\\t{əi}}')).toBe('ə͡i')
  })

  test('保留未知字符与普通文本', () => {
    expect(renderTipa('前缀 \\textipa{ˈθɪŋ} 后缀')).toBe('前缀 ˈθɪŋ 后缀')
    expect(renderTipa('没有 TIPA')).toBe('没有 TIPA')
  })

  test('未闭合时原样返回', () => {
    expect(renderTipa('\\textipa{N')).toBe('\\textipa{N')
  })
})

test('isTipaToken 只认含反斜杠的短输入', () => {
  expect(isTipaToken('\\:t')).toBe(true)
  expect(isTipaToken('\\*j')).toBe(true)
  expect(isTipaToken('quick')).toBe(false)
})
