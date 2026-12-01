export type TextMatch = {
  /** 段落内起始偏移（含） */
  start: number
  /** 段落内结束偏移（不含） */
  end: number
}

/**
 * 全文（按段落）查找：大小写不敏感、支持短语（空格/标点原样匹配）。
 * 返回互不重叠的出现位置。
 */
export function findTextMatches(text: string, query: string): TextMatch[] {
  if (!query || query.trim().length === 0) return []

  const haystack = text.toLowerCase()
  const needle = query.toLowerCase()
  if (needle.length === 0) return []

  const matches: TextMatch[] = []
  let from = 0
  while (from <= haystack.length - needle.length) {
    const index = haystack.indexOf(needle, from)
    if (index < 0) break
    matches.push({ start: index, end: index + needle.length })
    from = index + Math.max(1, needle.length)
  }

  return matches
}
