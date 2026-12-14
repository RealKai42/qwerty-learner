import { autoLevelTogglePatch, entryStatsToDbPatch, resolveAutoEntryStats } from '../../src/core/practice/entry-stats'
import { normalizeWordStats } from '../../src/core/practice/level'
import { expect, test } from '@playwright/test'

const stats = normalizeWordStats({ level: 2, streak: 1, correctCount: 4, rusty: true, mastered: true })

test('打字统计映射到对应字段', () => {
  expect(entryStatsToDbPatch(stats, 'typing', 123)).toEqual({
    level: 2,
    streak: 1,
    correctCount: 4,
    rusty: true,
    mastered: true,
    lastPracticedAt: 123,
  })
})

test('默写统计映射到独立字段', () => {
  expect(entryStatsToDbPatch(stats, 'dictation', 123, 456)).toEqual({
    dictationLevel: 2,
    dictationStreak: 1,
    dictationCorrectCount: 4,
    dictationRusty: true,
    dictationMastered: true,
    dictationMasteredAt: 456,
    dictationLastPracticedAt: 123,
  })
})

test('自动熟练度开关只写对应模式', () => {
  expect(autoLevelTogglePatch('typing', true)).toEqual({ autoLevelDisabled: true })
  expect(autoLevelTogglePatch('dictation', false)).toEqual({ dictationAutoLevelDisabled: false })
})

test('自动关闭时不写统计', () => {
  const result = resolveAutoEntryStats({ level: 2, streak: 1, autoLevelDisabled: true }, 0, 123)
  expect(result.shouldWrite).toBe(false)
  expect(result.stats).toMatchObject({ level: 2, streak: 1, autoLevelDisabled: true })
})

test('自动开启时按错误情况升级或标记生疏', () => {
  const clean = resolveAutoEntryStats({ level: 2, streak: 4 }, 0, 123)
  expect(clean.shouldWrite).toBe(true)
  expect(clean.stats).toMatchObject({ level: 3, streak: 0, correctCount: 1 })

  const error = resolveAutoEntryStats({ level: 2, streak: 4 }, 1, 123)
  expect(error.shouldWrite).toBe(true)
  expect(error.stats).toMatchObject({ level: 2, streak: 0, rusty: true })
})
