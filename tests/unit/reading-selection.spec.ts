import { snapSelectionToWordBoundary } from '../../src/core/reading/selection'
import { expect, test } from '@playwright/test'

test.describe('snapSelectionToWordBoundary', () => {
  test('把半截单词扩成完整单词', () => {
    expect(snapSelectionToWordBoundary('The quick brown fox', 4, 'quic')).toEqual({ start: 4, phrase: 'quick' })
  })

  test('两端都切在单词中间时同时扩', () => {
    expect(snapSelectionToWordBoundary('The quick brown fox', 6, 'ick bro')).toEqual({ start: 4, phrase: 'quick brown' })
  })

  test('完整单词保持不变', () => {
    expect(snapSelectionToWordBoundary('The quick brown fox', 4, 'quick')).toEqual({ start: 4, phrase: 'quick' })
  })
})
