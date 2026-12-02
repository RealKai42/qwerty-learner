import { parseCsvWordList } from '../../src/utils/csv-word-list'
import { expect, test } from '@playwright/test'

test.describe('parseCsvWordList', () => {
  test('单词,释义[,音标]', () => {
    const entries = parseCsvWordList('abandon,放弃；抛弃\napple,苹果,ˈæpl,ˈæpl')
    expect(entries).toEqual([
      { name: 'abandon', trans: ['放弃', '抛弃'], usphone: '', ukphone: '' },
      { name: 'apple', trans: ['苹果'], usphone: 'ˈæpl', ukphone: 'ˈæpl' },
    ])
  })

  test('跳过表头', () => {
    expect(parseCsvWordList('word,trans\nabandon,放弃')[0]).toEqual({
      name: 'abandon',
      trans: ['放弃'],
      usphone: '',
      ukphone: '',
    })
  })

  test('引号字段里的逗号', () => {
    expect(parseCsvWordList('"hello, world",打招呼')[0].name).toBe('hello, world')
  })

  test('去重与空行', () => {
    expect(parseCsvWordList('a,1\n\nA,2\nb,3')).toHaveLength(2)
  })
  test('纯单词模式：逗号分隔的多个词', () => {
    const entries = parseCsvWordList('abandon,apple\nbanana', 'words')
    expect(entries.map((entry) => entry.name)).toEqual(['abandon', 'apple', 'banana'])
    expect(entries[0].trans).toEqual([])
  })

  test('纯单词模式去重', () => {
    expect(parseCsvWordList('apple,Apple\nbanana', 'words')).toHaveLength(2)
  })
})
