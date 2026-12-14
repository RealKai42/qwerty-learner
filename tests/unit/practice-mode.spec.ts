import { getItemStats } from '../../src/core/practice/item-stats'
import { applyCleanCompletion, applyManualLevel, shouldIncludeWord } from '../../src/core/practice/level'
import { buildListPracticeWords } from '../../src/core/practice/list-words'
import { isAdjacentTypingError, isHandTransposition, isMinorTypingError, typingHandOf } from '../../src/core/practice/typing-error'
import type { IWordListItem } from '../../src/utils/db/word-list'
import { expect, test } from '@playwright/test'

const base: IWordListItem = {
  id: 1,
  listId: 1,
  word: 'test',
  content: '**test**',
  kind: 'word',
  dict: 'cet4',
  createTime: 1,
}

test.describe('两套熟练度', () => {
  test('打字与默写字段互相独立', () => {
    const item: IWordListItem = {
      ...base,
      level: 2,
      streak: 1,
      correctCount: 8,
      rusty: false,
      dictationLevel: 0,
      dictationStreak: 0,
      dictationCorrectCount: 0,
      dictationRusty: true,
    }

    expect(getItemStats(item, 'typing')).toMatchObject({ level: 2, streak: 1, correctCount: 8, rusty: false })
    expect(getItemStats(item, 'dictation')).toMatchObject({ level: 0, streak: 0, correctCount: 0, rusty: true })
  })

  test('缺省默写字段从 0 开始', () => {
    expect(getItemStats(base, 'dictation')).toMatchObject({ level: 0, streak: 0, correctCount: 0, rusty: false })
  })
})

test('buildListPracticeWords 按模式选择 entryStats', () => {
  const item: IWordListItem = {
    ...base,
    content: '**test**',
    level: 2,
    streak: 1,
    correctCount: 8,
    dictationLevel: 0,
    dictationStreak: 0,
    dictationCorrectCount: 0,
    dictationRusty: true,
  }

  const typingWords = buildListPracticeWords([item], 'typing')
  const dictationWords = buildListPracticeWords([item], 'dictation')

  expect(typingWords[0].entryStats).toMatchObject({ level: 2, streak: 1, correctCount: 8 })
  expect(dictationWords[0].entryStats).toMatchObject({ level: 0, streak: 0, correctCount: 0, rusty: true })
})
test.describe('轻微输入错误', () => {
  test('新词首字符空格视为跳过朗读的轻微错误', () => {
    expect(isMinorTypingError(' ', 'a', 1)).toBe(true)
    expect(isMinorTypingError(' ', 'a', 2)).toBe(false)
  })

  test('空格/逗号/连字符互相误输入视为轻微错误', () => {
    expect(isMinorTypingError(' ', ',', 3)).toBe(true)
    expect(isMinorTypingError(',', ' ', 3)).toBe(true)
    expect(isMinorTypingError('-', ' ', 3)).toBe(true)
    expect(isMinorTypingError(' ', '-', 3)).toBe(true)
    expect(isMinorTypingError('a', 'b', 1)).toBe(false)
  })
})
test.describe('QWERTY 相邻键', () => {
  test('同排左右相邻才命中', () => {
    expect(isAdjacentTypingError('s', 'a', 'KeyS')).toBe(true)
    expect(isAdjacentTypingError('x', 'c', 'KeyX')).toBe(true)
    expect(isAdjacentTypingError('s', 'd', 'KeyS')).toBe(true)
    expect(isAdjacentTypingError('q', 'a', 'KeyQ')).toBe(false)
    expect(isAdjacentTypingError('s', 'q', 'KeyS')).toBe(false)
    expect(isAdjacentTypingError('s', 'a', 'KeyW')).toBe(false)
  })
})
test.describe('左右手转置', () => {
  test('b 归右手，g/h 分界', () => {
    expect(typingHandOf('KeyB')).toBe('right')
    expect(typingHandOf('KeyG')).toBe('left')
    expect(typingHandOf('KeyH')).toBe('right')
    expect(typingHandOf('KeyT')).toBe('left')
  })

  test('相邻字符互换且左右手不同', () => {
    expect(isHandTransposition('e', 'h', 'e', 'KeyE', 'KeyH')).toBe(true)
    expect(isHandTransposition('h', 't', 'h', 'KeyH', 'KeyT')).toBe(true)
    expect(isHandTransposition('e', 'h', 'e', 'KeyE', 'KeyR')).toBe(false)
    expect(isHandTransposition('e', 'h', 'e', 'KeyE', 'KeyE')).toBe(false)
  })
})

test.describe('永久掌握', () => {
  test('mastered 会从列表章节中过滤', () => {
    expect(shouldIncludeWord({ level: 0, streak: 0, correctCount: 1, rusty: false, mastered: true }, 0)).toBe(false)
    expect(shouldIncludeWord({ level: 4, streak: 0, correctCount: 1, rusty: false, mastered: true }, 11)).toBe(false)
  })

  test('自动完成保留 mastered，手动升级清除 mastered', () => {
    expect(applyCleanCompletion({ level: 3, streak: 0, correctCount: 1, rusty: false, mastered: true })).toMatchObject({
      mastered: true,
    })
    expect(applyManualLevel({ level: 3, streak: 0, correctCount: 1, rusty: false, mastered: true }, 4)).toMatchObject({
      level: 4,
      mastered: false,
    })
  })

  test('打字和默写的掌握状态独立', () => {
    const item: IWordListItem = {
      ...base,
      mastered: true,
      dictationMastered: false,
    }
    expect(getItemStats(item, 'typing').mastered).toBe(true)
    expect(getItemStats(item, 'dictation').mastered).toBe(false)
  })
})
