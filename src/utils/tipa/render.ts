import { TIPA_SYMBOLS } from './table'

const KEYS = Object.keys(TIPA_SYMBOLS).sort((left, right) => right.length - left.length)

/** 把 \textipa{} 的内层短输入按最长匹配转成 Unicode */
export function convertTipaInner(inner: string): string {
  let out = ''
  let index = 0

  while (index < inner.length) {
    const matched = KEYS.find((key) => inner.startsWith(key, index))
    if (matched) {
      out += TIPA_SYMBOLS[matched]
      index += matched.length
    } else {
      out += inner[index]
      index += 1
    }
  }

  return out
}

/** 从 `{` 开始找配对的 `}`，支持内层花括号；未闭合返回 null */
function findBraced(source: string, start: number): { inner: string; end: number } | null {
  let depth = 0

  for (let index = start; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1
    else if (source[index] === '}') {
      depth -= 1
      if (depth === 0) return { inner: source.slice(start + 1, index), end: index + 1 }
    }
  }

  return null
}

/**
 * 把正文里的 `\textipa{...}` 渲染成 Unicode。
 * - 只处理外层 `\textipa{...}`，内层按 TIPA 短输入映射；
 * - 未知字符原样保留；
 * - 未闭合的 `\textipa{` 原样返回。
 */
/** 判断一个练习 token 是否是 TIPA 短输入 */
export function isTipaToken(value: string): boolean {
  return value.includes('\\')
}

export function renderTipa(source: string): string {
  if (!source.includes('\\textipa')) return source

  let out = ''
  let index = 0

  while (index < source.length) {
    if (source.startsWith('\\textipa{', index)) {
      const found = findBraced(source, index + '\\textipa'.length)
      if (found) {
        out += convertTipaInner(found.inner)
        index = found.end
        continue
      }
    }

    out += source[index]
    index += 1
  }

  return out
}
