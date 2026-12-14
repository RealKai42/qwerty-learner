/**
 * 词库 JSON 里的 trans 字段并不总是字符串数组（部分词库是字符串或 null），
 * 列表展示前统一收敛成字符串数组，避免 .join / .some 报错。
 */
export function normalizeTrans(trans: unknown): string[] {
  if (Array.isArray(trans)) {
    return trans.filter((item): item is string => typeof item === 'string')
  }
  if (typeof trans === 'string') {
    return [trans]
  }
  return []
}
