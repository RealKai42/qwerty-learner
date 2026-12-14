import { buildListPracticeWords } from '../../src/core/practice'
import { applyCleanCompletion, applyError, applyManualLevel, normalizeWordStats, shouldIncludeWord } from '../../src/core/practice/level'
import { expect, test } from '@playwright/test'

test.describe('活跃等级', () => {
  test('归一化与边界', () => {
    expect(normalizeWordStats(undefined)).toEqual({
      level: 0,
      streak: 0,
      correctCount: 0,
      rusty: false,
      mastered: false,
      autoLevelDisabled: false,
      lastPracticedAt: undefined,
    })
    expect(normalizeWordStats({ level: 9, streak: -1, correctCount: -2 }).level).toBe(4)
    expect(normalizeWordStats({ level: 9, streak: -1, correctCount: -2 }).streak).toBe(0)
  })

  test('包含周期', () => {
    expect(shouldIncludeWord({ level: 0 }, 0)).toBe(true)
    expect(shouldIncludeWord({ level: 1 }, 0)).toBe(false)
    expect(shouldIncludeWord({ level: 1 }, 1)).toBe(true)
    expect(shouldIncludeWord({ level: 2 }, 2)).toBe(true)
    expect(shouldIncludeWord({ level: 2 }, 3)).toBe(false)
    expect(shouldIncludeWord({ level: 3 }, 5)).toBe(true)
    expect(shouldIncludeWord({ level: 4 }, 11)).toBe(true)
    expect(shouldIncludeWord({ level: 4 }, 10)).toBe(false)
    expect(shouldIncludeWord({ level: 4, rusty: true }, 1)).toBe(true)
  })

  test('零错误连续三次升级', () => {
    let stats = normalizeWordStats(undefined)
    stats = applyCleanCompletion(stats)
    stats = applyCleanCompletion(stats)
    expect(stats.level).toBe(0)
    expect(stats.streak).toBe(2)
    stats = applyCleanCompletion(stats)
    expect(stats.level).toBe(1)
    expect(stats.streak).toBe(0)
  })

  test('升级所需次数为 3 / 3 / 5 / 10', () => {
    let level = 0
    const thresholds = [3, 3, 5, 10]
    for (const threshold of thresholds) {
      let stats = normalizeWordStats({ level })
      for (let index = 0; index < threshold; index++) stats = applyCleanCompletion(stats)
      expect(stats.level).toBe(level + 1)
      level += 1
    }
    expect(level).toBe(4)
  })

  test('错误标记生疏、清零连续、等级不变', () => {
    const stats = applyError({ level: 2, streak: 2, correctCount: 5 })
    expect(stats.level).toBe(2)
    expect(stats.streak).toBe(0)
    expect(stats.rusty).toBe(true)
    expect(stats.correctCount).toBe(5)
  })

  test('生疏词升级时清除生疏并降一级', () => {
    const stats = applyCleanCompletion({ level: 2, streak: 4, correctCount: 4, rusty: true })
    expect(stats.rusty).toBe(false)
    expect(stats.level).toBe(1)
    expect(stats.streak).toBe(0)
  })

  test('生疏词在 0 级升级只清除生疏', () => {
    const stats = applyCleanCompletion({ level: 0, streak: 2, rusty: true })
    expect(stats.level).toBe(0)
    expect(stats.rusty).toBe(false)
    expect(stats.streak).toBe(0)
  })

  test('手动改等级清零连续并清除生疏', () => {
    const stats = applyManualLevel({ level: 3, streak: 4, rusty: true, correctCount: 7 }, 0)
    expect(stats).toMatchObject({ level: 0, streak: 0, rusty: false, correctCount: 7 })
  })
  test('词单练习词携带条目统计', () => {
    const words = buildListPracticeWords([
      {
        id: 7,
        listId: 1,
        word: 'abandon',
        content: '**abandon**',
        kind: 'word',
        dict: '',
        level: 2,
        streak: 1,
        correctCount: 3,
        rusty: false,
        createTime: 0,
      } as never,
    ])
    expect(words[0].entryId).toBe(7)
    expect(words[0].entryStats).toEqual({ level: 2, streak: 1, correctCount: 3, rusty: false, mastered: false, autoLevelDisabled: false })
  })
})

test('关闭自动熟练度后不再自动升级或标记生疏', () => {
  const clean = applyCleanCompletion({ level: 2, streak: 4, correctCount: 6, autoLevelDisabled: true })
  expect(clean).toMatchObject({ level: 2, streak: 4, correctCount: 6, rusty: false, autoLevelDisabled: true })
  const error = applyError({ level: 2, streak: 4, correctCount: 6, autoLevelDisabled: true })
  expect(error).toMatchObject({ level: 2, streak: 4, correctCount: 6, rusty: false, autoLevelDisabled: true })
  expect(applyManualLevel({ level: 2, autoLevelDisabled: true }, 4).autoLevelDisabled).toBe(true)
})
