import { parseDefaultManifest } from '@/core/default-content'
import { expect, test } from '@playwright/test'

test.describe('默认内容 manifest', () => {
  test('解析并规范化条目', () => {
    const result = parseDefaultManifest({
      version: 2,
      lists: [{ key: 'linux', name: 'Linux', kind: 'markdown', file: 'linux.md', description: '场景' }],
    })
    expect(result.version).toBe(2)
    expect(result.lists).toEqual([{ key: 'linux', name: 'Linux', kind: 'markdown', file: 'linux.md', description: '场景' }])
  })

  test('拒绝重复 key', () => {
    expect(() =>
      parseDefaultManifest({
        lists: [
          { key: 'same', name: 'A', kind: 'markdown', file: 'a.md' },
          { key: 'same', name: 'B', kind: 'markdown', file: 'b.md' },
        ],
      }),
    ).toThrow('key 重复')
  })

  test('拒绝缺少字段的条目', () => {
    expect(() => parseDefaultManifest({ lists: [{ key: 'x', name: 'X', kind: 'markdown' }] })).toThrow('缺少 key/name/file/kind')
  })
})
