import { shouldAppendRetryCopy } from '../../src/core/practice/retry'
import { expect, test } from '@playwright/test'

test('加练副本是否继续追加', () => {
  expect(shouldAppendRetryCopy({ isOpen: true, isRetryWord: false, blockRetryFromRetry: true })).toBe(true)
  expect(shouldAppendRetryCopy({ isOpen: true, isRetryWord: true, blockRetryFromRetry: true })).toBe(false)
  expect(shouldAppendRetryCopy({ isOpen: true, isRetryWord: true, blockRetryFromRetry: false })).toBe(true)
  expect(shouldAppendRetryCopy({ isOpen: false, isRetryWord: false, blockRetryFromRetry: false })).toBe(false)
})
