import { withValidKeys, withoutKeys } from '@/utils/db/word-keys'
import { expect, test } from '@playwright/test'

const record = {
  id: '0a',
  word: 'cancel',
  dict: 'cet4',
  mode: 'copy',
  timeStamp: 1_800_000_000,
  time: 9000,
  correctCount: 60,
  wrongCount: 1,
  mistakes: [{ word: 'order', count: 1 }],
}
const keys = [
  { word: 'I', timing: [] },
  { word: 'had', timing: [120, 95], mistakes: { 1: ['s'] } },
  { word: 'cancel', timing: [100, 90, 80, 120, 95], isHidden: true },
]

test('a record is as good with keys as without, as the records from before the keys were saved', () => {
  expect(withValidKeys({ ...record, keys })).toEqual({ ...record, keys })
  expect(withValidKeys(record)).toBe(record)
})

test('broken keys are left out, and the record stays', () => {
  const broken: unknown[] = [
    'none',
    7,
    null,
    [null],
    [{ timing: [1] }],
    [{ word: 'had' }],
    [{ word: 'had', timing: 'fast' }],
    [{ word: 'had', timing: [100, 'fast'] }],
    [{ word: 'had', timing: [100, -1] }],
    [{ word: 'had', timing: [100, NaN] }],
    [{ word: 'had', timing: [1, 1], mistakes: 5 }],
    [{ word: 'had', timing: [1, 1], mistakes: { 1: 's' } }],
    [{ word: 'had', timing: [1, 1], mistakes: { 1: [5] } }],
    [...keys, { word: 5, timing: [] }],
  ]
  broken.forEach((keys) => {
    expect(withValidKeys({ ...record, keys }), JSON.stringify(keys)).toEqual(record)
  })
})

test('the copy for the storage has no keys, and the record itself is not changed', () => {
  const withKeys = { ...record, keys }
  expect(withoutKeys(withKeys)).toEqual(record)
  expect(withKeys.keys).toBe(keys)
  expect(withoutKeys(record)).toEqual(record)
})
