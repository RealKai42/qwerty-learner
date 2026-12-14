import { applyCleanCompletion, applyError, normalizeWordStats } from './level'
import type { PracticeStatsMode, WordPracticeStats } from './level'

/**
 * 词单条目的统计写入字段。
 * 打字/默写共用同一套字段映射，避免面板、Word 完成回写、批量操作各写一份。
 */
export type EntryStatsDbPatch = {
  level?: number
  streak?: number
  correctCount?: number
  rusty?: boolean
  mastered?: boolean
  masteredAt?: number
  autoLevelDisabled?: boolean
  lastPracticedAt?: number
  dictationLevel?: number
  dictationStreak?: number
  dictationCorrectCount?: number
  dictationRusty?: boolean
  dictationMastered?: boolean
  dictationMasteredAt?: number
  dictationAutoLevelDisabled?: boolean
  dictationLastPracticedAt?: number
}

/** 把一份统计快照转换成 wordListItems 的打字/默写字段 */
export function entryStatsToDbPatch(
  stats: WordPracticeStats,
  mode: PracticeStatsMode,
  practicedAt: number,
  masteredAt?: number,
): EntryStatsDbPatch {
  if (mode === 'dictation') {
    return {
      dictationLevel: stats.level,
      dictationStreak: stats.streak,
      dictationCorrectCount: stats.correctCount,
      dictationRusty: stats.rusty,
      dictationMastered: stats.mastered,
      ...(masteredAt === undefined ? {} : { dictationMasteredAt: masteredAt }),
      dictationLastPracticedAt: practicedAt,
    }
  }

  return {
    level: stats.level,
    streak: stats.streak,
    correctCount: stats.correctCount,
    rusty: stats.rusty,
    mastered: stats.mastered,
    ...(masteredAt === undefined ? {} : { masteredAt }),
    lastPracticedAt: practicedAt,
  }
}

/** 只切换自动熟练度开关，不碰其他统计 */
export function autoLevelTogglePatch(mode: PracticeStatsMode, disabled: boolean): EntryStatsDbPatch {
  return mode === 'dictation' ? { dictationAutoLevelDisabled: disabled } : { autoLevelDisabled: disabled }
}

/**
 * 完成一个条目时的自动统计决策。
 * - 关闭自动熟练度：不改动任何统计，也不写 DB；
 * - 开启：零错误升级，有错误标记生疏。
 */
export function resolveAutoEntryStats(
  stats: Partial<WordPracticeStats> | null | undefined,
  wrongCount: number,
  practicedAt: number,
): { stats: WordPracticeStats; shouldWrite: boolean } {
  const base = normalizeWordStats(stats)
  if (base.autoLevelDisabled) return { stats: base, shouldWrite: false }

  return {
    stats: wrongCount === 0 ? applyCleanCompletion(base, practicedAt) : applyError(base, practicedAt),
    shouldWrite: true,
  }
}
