import { findRetryCopyIndexes } from '../../src/core/practice/retry'
import { expect, test } from '@playwright/test'

test.describe('撤销错题时移除加练', () => {
  test('只定位对应源词的 retry 副本', () => {
    const words = [
      { name: 'abandon', retry: false },
      { name: 'abandon', retry: true, retrySourceIndex: 0 },
      { name: 'apple', retry: false },
      { name: 'abandon', retry: true, retrySourceIndex: 0 },
      { name: 'apple', retry: true, retrySourceIndex: 2 },
    ]
    expect(findRetryCopyIndexes(words, 0)).toEqual([3, 1])
    expect(findRetryCopyIndexes(words, 2)).toEqual([4])
    expect(findRetryCopyIndexes(words, 9)).toEqual([])
  })

  test('移除对应副本后其他词保持顺序', () => {
    const words = [{ name: 'abandon' }, { name: 'abandon', retry: true, retrySourceIndex: 0 }, { name: 'apple' }]
    const indexes = new Set(findRetryCopyIndexes(words, 0))
    expect(words.filter((_, index) => !indexes.has(index)).map((word) => word.name)).toEqual(['abandon', 'apple'])
  })
})
