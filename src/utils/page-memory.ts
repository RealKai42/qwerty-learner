/** 从 localStorage 读取章节记忆（绕过 atom 首渲染的异步初始化） */
export function readPageMemory(storageKey: string): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(storageKey)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return parsed as Record<string, number>
  } catch {
    return {}
  }
}

/**
 * 解析列表的当前章：localStorage 优先，其次 atom 值，最后 0。
 * 用于刷新后立即点「开始练习」时，避免 atom 尚未从 storage 初始化而丢失进度。
 */
export function resolvePageMemory(storageKey: string, atomValue: Record<string, number>, key: string, legacyKey?: string): number {
  const stored = readPageMemory(storageKey)
  const value =
    stored[key] ?? (legacyKey ? stored[legacyKey] : undefined) ?? atomValue[key] ?? (legacyKey ? atomValue[legacyKey] : undefined)

  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0
}
