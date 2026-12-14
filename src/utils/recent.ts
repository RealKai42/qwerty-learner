/** 最近队列：按 key 去重（保留最新的第一项），并限制数量 */
export function dedupeRecent<T>(items: T[], key: (item: T) => string, max = 5): T[] {
  const seen = new Set<string>()
  const result: T[] = []

  for (const item of items) {
    const itemKey = key(item)
    if (seen.has(itemKey)) continue
    seen.add(itemKey)
    result.push(item)
    if (result.length >= max) break
  }

  return result
}
