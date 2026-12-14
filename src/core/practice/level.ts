export type PracticeStatsMode = 'typing' | 'dictation'

export type WordPracticeStats = {
  level: number
  streak: number
  correctCount: number
  rusty: boolean
  /** 用户手动标记为永久掌握，不再进入列表练习 */
  mastered?: boolean
  /** 关闭自动熟练度：完成时不自动升级/降级/标记生疏 */
  autoLevelDisabled?: boolean
  lastPracticedAt?: number
}

export const MAX_LEVEL = 4

/** 升到 1 / 2 / 3 / 4 级所需的连续零错误次数 */
export const LEVEL_UP_STREAK = [3, 3, 5, 10]

/** 等级 0..4 的出现周期（每 N 次列表练习出现一次；等级 0 是每次） */
export const LEVEL_CYCLES = [1, 2, 3, 6, 12]

export function clampLevel(level: number): number {
  if (!Number.isFinite(level)) return 0
  return Math.max(0, Math.min(MAX_LEVEL, Math.floor(level)))
}

export function normalizeWordStats(stats?: Partial<WordPracticeStats> | null): WordPracticeStats {
  return {
    level: clampLevel(stats?.level ?? 0),
    streak: Math.max(0, Math.floor(stats?.streak ?? 0)),
    correctCount: Math.max(0, Math.floor(stats?.correctCount ?? 0)),
    rusty: Boolean(stats?.rusty),
    mastered: Boolean(stats?.mastered),
    autoLevelDisabled: Boolean(stats?.autoLevelDisabled),
    lastPracticedAt: stats?.lastPracticedAt,
  }
}

/**
 * 本次列表练习是否要包含这个词。
 * - 生疏 / 等级 0：每次练习都出现；
 * - 等级 L：第 (k+1) 次练习出现当且仅当 (k+1) % cycle[L] === 0（k = 已完成练习次数）。
 */
export function shouldIncludeWord(stats: Partial<WordPracticeStats> | null | undefined, completedPractices: number): boolean {
  const normalized = normalizeWordStats(stats)
  if (normalized.mastered) return false
  if (normalized.rusty) return true
  if (normalized.level === 0) return true

  const cycle = LEVEL_CYCLES[normalized.level] ?? LEVEL_CYCLES[MAX_LEVEL]
  const practiceNumber = Math.max(0, Math.floor(completedPractices)) + 1
  return practiceNumber % cycle === 0
}

/** 零错误完成：连续次数 +1，够了就升级；生疏词升级时清除生疏并降一级 */
export function applyCleanCompletion(stats: Partial<WordPracticeStats> | null | undefined, lastPracticedAt?: number): WordPracticeStats {
  const current = normalizeWordStats(stats)
  if (current.autoLevelDisabled) return current

  let level = current.level
  let streak = current.streak + 1
  let rusty = current.rusty

  if (level < MAX_LEVEL && streak >= LEVEL_UP_STREAK[level]) {
    streak = 0
    if (rusty) {
      rusty = false
      level = Math.max(level - 1, 0)
    } else {
      level = Math.min(level + 1, MAX_LEVEL)
    }
  } else if (level === MAX_LEVEL && rusty && streak >= LEVEL_UP_STREAK[MAX_LEVEL - 1]) {
    // 满级生疏词：用同样的升级条件清除生疏并降一级
    streak = 0
    rusty = false
    level = Math.max(level - 1, 0)
  }

  return {
    level,
    streak,
    correctCount: current.correctCount + 1,
    rusty,
    mastered: current.mastered,
    autoLevelDisabled: current.autoLevelDisabled,
    lastPracticedAt: lastPracticedAt ?? current.lastPracticedAt,
  }
}

/** 有错误的完成：标记生疏、清零连续次数，等级不变 */
export function applyError(stats: Partial<WordPracticeStats> | null | undefined, lastPracticedAt?: number): WordPracticeStats {
  const current = normalizeWordStats(stats)
  if (current.autoLevelDisabled) return current

  return {
    level: current.level,
    streak: 0,
    correctCount: current.correctCount,
    rusty: true,
    mastered: current.mastered,
    autoLevelDisabled: current.autoLevelDisabled,
    lastPracticedAt: lastPracticedAt ?? current.lastPracticedAt,
  }
}

/** 手动改等级：只保留等级，清零连续次数并清除生疏 */
export function applyManualLevel(stats: Partial<WordPracticeStats> | null | undefined, level: number): WordPracticeStats {
  const current = normalizeWordStats(stats)
  return {
    level: clampLevel(level),
    streak: 0,
    correctCount: current.correctCount,
    rusty: false,
    mastered: false,
    autoLevelDisabled: current.autoLevelDisabled,
    lastPracticedAt: current.lastPracticedAt,
  }
}
