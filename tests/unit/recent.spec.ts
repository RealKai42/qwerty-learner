import { dedupeRecent } from '../../src/utils/recent'
import { expect, test } from '@playwright/test'

test.describe('dedupeRecent', () => {
  test('按 key 去重，保留最新（数组前面的）一项', () => {
    const items = [
      { word: 'a', time: 3 },
      { word: 'b', time: 2 },
      { word: 'a', time: 1 },
    ]
    expect(dedupeRecent(items, (item) => item.word)).toEqual([
      { word: 'a', time: 3 },
      { word: 'b', time: 2 },
    ])
  })

  test('最多保留 max 条', () => {
    const items = Array.from({ length: 10 }, (_, index) => ({ word: `w${index}` }))
    expect(dedupeRecent(items, (item) => item.word)).toHaveLength(5)
    expect(dedupeRecent(items, (item) => item.word, 2)).toHaveLength(2)
  })

  test('空数组与自定义 key', () => {
    expect(dedupeRecent<{ id: number }>([], (item) => String(item.id))).toEqual([])
    expect(dedupeRecent([{ id: 1 }, { id: 2 }, { id: 1 }], (item) => String(item.id), 5)).toEqual([{ id: 1 }, { id: 2 }])
  })
})
