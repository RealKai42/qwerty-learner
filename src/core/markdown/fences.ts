export type FenceRange = {
  start: number
  end: number
  marker: string
  info: string
}

type FenceLine = {
  marker: string
  info: string
}

function fenceLine(line: string): FenceLine | null {
  const matched = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line)
  if (!matched) return null
  return { marker: matched[1], info: matched[2].trim() }
}

/** 扫描 Markdown 围栏代码块，返回源码偏移区间 */
export function codeBlockRanges(source: string): FenceRange[] {
  const ranges: FenceRange[] = []
  let offset = 0
  let open: { start: number; marker: string; info: string } | null = null

  for (const rawLine of source.split('\n')) {
    const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine
    const matched = fenceLine(line)
    if (!open && matched) {
      open = { start: offset, marker: matched.marker, info: matched.info }
    } else if (open && matched && matched.marker[0] === open.marker[0] && matched.marker.length >= open.marker.length) {
      ranges.push({ start: open.start, end: offset + rawLine.length, marker: open.marker, info: open.info })
      open = null
    }
    offset += rawLine.length + 1
  }

  if (open) ranges.push({ start: open.start, end: source.length, marker: open.marker, info: open.info })
  return ranges
}

/** 把围栏代码块替换为空格，保留代码块外的文本用于朗读/摘要 */
export function stripFencedCodeBlocks(source: string): string {
  const ranges = codeBlockRanges(source)
  if (ranges.length === 0) return source
  let result = ''
  let cursor = 0
  for (const range of ranges) {
    result += source.slice(cursor, range.start) + ' '
    cursor = range.end
  }
  return result + source.slice(cursor)
}

/** 当前单元是否包含 @phrase / phrase 围栏 */
export function hasPhraseBlock(source: string): boolean {
  return codeBlockRanges(source).some((range) => /^(?:@phrase|phrase)\b/.test(range.info))
}

/**
 * 把由空行切开的段落标记为代码段，供阅读模式跳过选择/点击。
 * 与 codeBlockRanges 保持同一套围栏识别规则；混合正文段落仍按整段处理。
 */
export function codeParagraphIndexes(paragraphs: string[]): Set<number> {
  const result = new Set<number>()
  let fence: string | null = null

  paragraphs.forEach((paragraph, index) => {
    let marked = false
    for (const line of paragraph.split('\n')) {
      const matched = fenceLine(line.replace(/\r$/, ''))
      if (!fence && matched) {
        fence = matched.marker
        marked = true
        continue
      }
      if (fence) {
        marked = true
        if (matched && matched.marker[0] === fence[0] && matched.marker.length >= fence.length) fence = null
      }
    }
    if (marked) result.add(index)
  })

  return result
}
