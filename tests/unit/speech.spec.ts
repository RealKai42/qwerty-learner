import { computeSentenceStartDelay } from '../../src/utils/speech'
import { expect, test } from '@playwright/test'

test.describe('句子预启动延迟', () => {
  test('按单词时长减去提前量', () => {
    expect(computeSentenceStartDelay(1000, 300)).toBe(700)
    expect(computeSentenceStartDelay(2000, 300)).toBe(1700)
    expect(computeSentenceStartDelay(300, 300)).toBe(0)
    expect(computeSentenceStartDelay(1000, 2000)).toBe(0)
  })

  test('不预启动的情况', () => {
    expect(computeSentenceStartDelay(1000, 0)).toBeNull()
    expect(computeSentenceStartDelay(1000, -50)).toBeNull()
    expect(computeSentenceStartDelay(undefined, 300)).toBeNull()
    expect(computeSentenceStartDelay(0, 300)).toBeNull()
  })
})
