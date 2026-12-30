import { replay } from '@/utils/memorize/schedule'
import { createSlowRecallReader, getThinkingTime, isSlowRecall } from '@/utils/review/slowRecall'
import { expect, test } from '@playwright/test'

const recall = (firstKeyTime?: number, timing = [100, 200, 150]) => ({ dictation: 'hideAll' as const, firstKeyTime, timing })

test('the time to think is the longest stop, before the word or in it', () => {
  expect(getThinkingTime(recall(900))).toBe(900)
  expect(getThinkingTime(recall(900, [100, 7000]))).toBe(7000)
  expect(getThinkingTime(recall(undefined))).toBe(200)
  expect(getThinkingTime(recall(undefined, []))).toBeUndefined()
})

test('it says nothing about a word in view, one that is heard, one that was looked up, or a user who was away', () => {
  expect(getThinkingTime({ ...recall(8000), dictation: undefined })).toBeUndefined()
  expect(getThinkingTime({ ...recall(8000), isListening: true })).toBeUndefined()
  expect(getThinkingTime({ ...recall(8000), isPeeked: true })).toBeUndefined()
  expect(getThinkingTime(recall(30_000))).toBe(30_000)
  expect(getThinkingTime(recall(30_001))).toBeUndefined()
  expect(getThinkingTime(recall(8000, [100, 60_000]))).toBeUndefined()
})

test('slow is 6 seconds, and twice the usual time of the user', () => {
  const usual = (time: number) => new Array(10).fill(time)
  expect(isSlowRecall(undefined, usual(1000))).toBe(false)
  expect(isSlowRecall(5999, usual(1000))).toBe(false)
  expect(isSlowRecall(6000, usual(1000))).toBe(true)
  expect(isSlowRecall(6000, usual(3000))).toBe(true)
  expect(isSlowRecall(7999, usual(4000))).toBe(false)
  expect(isSlowRecall(8000, usual(4000))).toBe(true)
})

test('someone who is late with every word is slow with the first ones only', () => {
  const isSlow = createSlowRecallReader()
  const results = new Array(30).fill(7000).map((time) => isSlow(recall(time)))
  expect(results.lastIndexOf(true)).toBe(4)
  expect(isSlow(recall(15_000))).toBe(true)
  // The usual time follows the user.
  for (let i = 0; i < 20; i++) isSlow(recall(1000))
  expect(isSlow(recall(7000))).toBe(true)
})

test('words after a break do not count as usual', () => {
  const isSlow = createSlowRecallReader()
  for (let i = 0; i < 6; i++) isSlow(recall(5000))
  for (let i = 0; i < 20; i++) isSlow(recall(undefined))
  expect(isSlow(recall(7000))).toBe(false)
})

test('a word on the cards comes back sooner when it came to mind late, and later than a forgotten one', () => {
  const dueAfter = (last: { isRecalled: boolean; isSlow?: boolean }) =>
    replay([
      { day: 0, isRecalled: true },
      { day: 3, isRecalled: true },
      { day: 17, ...last },
    ])?.dueDay as number
  const [forgotten, slow, quick] = [
    dueAfter({ isRecalled: false }),
    dueAfter({ isRecalled: true, isSlow: true }),
    dueAfter({ isRecalled: true }),
  ]
  expect(forgotten).toBeLessThan(slow)
  expect(slow).toBeLessThan(quick)
})
