import { hasPhraseBlock } from './fences'

export type MdReadMode = 'all' | 'first' | 'current'

export type MarkdownDirectiveParse = {
  body: string
  readMode: MdReadMode
  warning: string | null
}

/**
 * 读取 unit 顶部的 @read 指令，并把它从正文中移除。
 * 指令只在 unit 顶部连续出现时生效；@phrase 默认 first，其余默认 all。
 */
export function parseMarkdownUnitDirectives(source: string): MarkdownDirectiveParse {
  const normalized = source.replace(/\r\n?/g, '\n')
  const lines = normalized.split('\n')
  let index = 0
  let readMode: MdReadMode = hasPhraseBlock(normalized) ? 'first' : 'all'
  let warning: string | null = null

  while (index < lines.length) {
    const line = lines[index].trim()
    if (!line) break
    const matched = /^<!--\s*@read\s+(\S+)\s*-->$/.exec(line)
    if (!matched) break
    const value = matched[1]
    if (value === 'all' || value === 'first' || value === 'current') {
      readMode = value
    } else {
      warning = `@read 只支持 all / first / current，已按默认值处理：${value}`
    }
    index += 1
  }

  return {
    body: lines.slice(index).join('\n').trim(),
    readMode,
    warning,
  }
}
