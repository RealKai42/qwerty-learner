/**
 * Markdown 练习单元的解析。
 *
 * 约定：
 * - 以 Markdown 分割线（独占一行的 --- / *** / ___）作为单元边界；
 * - 单元中用 **双星号** 标记的内容才是需要练习的单词，其余内容作为上下文渲染；
 * - 代码块和行内代码里的 ** 不参与练习。
 *
 * 这里只做纯字符串处理，不依赖任何 markdown 库，方便单独测试。
 */

/** 占位符包裹符：用私有区字符，避免与用户文本冲突 */
export const PLACEHOLDER_START = '\uE000'
export const PLACEHOLDER_END = '\uE001'

export type ParsedMarkdownUnit = {
  /** 单元原始 markdown 源码 */
  source: string
  /** 渲染用源码：**单词** 被替换成占位符 */
  renderSource: string
  /** 需要练习的单词，顺序与源码中出现的顺序一致 */
  words: string[]
}

export type MarkdownPracticeWord = {
  text: string
  unitIndex: number
  boldIndex: number
}

export function placeholderOf(index: number): string {
  return `${PLACEHOLDER_START}${index}${PLACEHOLDER_END}`
}

/** 每次调用返回新的正则，避免 g 标志的 lastIndex 状态被复用 */
export function createPlaceholderRegExp(): RegExp {
  return new RegExp(`${PLACEHOLDER_START}(\\d+)${PLACEHOLDER_END}`, 'g')
}

function isThematicBreak(line: string): boolean {
  return /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/.test(line)
}

function matchFence(line: string): string | null {
  const matched = /^ {0,3}(`{3,}|~{3,})/.exec(line)
  return matched ? matched[1] : null
}

/**
 * 按分割线把整段 Markdown 切成单元，代码块内的分割线不生效。
 */
export function splitMarkdownUnits(input: string): string[] {
  const lines = input.replace(/\r\n?/g, '\n').split('\n')
  const chunks: string[] = []
  let current: string[] = []
  let fence: string | null = null

  for (const line of lines) {
    const fenceMatch = matchFence(line)

    if (fence) {
      current.push(line)
      if (fenceMatch && fenceMatch[0] === fence[0] && fenceMatch.length >= fence.length) {
        fence = null
      }
      continue
    }

    if (fenceMatch) {
      fence = fenceMatch
      current.push(line)
      continue
    }

    if (isThematicBreak(line)) {
      chunks.push(current.join('\n'))
      current = []
      continue
    }

    current.push(line)
  }

  chunks.push(current.join('\n'))

  return chunks.map((chunk) => chunk.trim()).filter((chunk) => chunk.length > 0)
}

/**
 * 提取单元里所有 **加粗** 的内容，并生成渲染用源码。
 */
export function extractPracticeWords(source: string): { words: string[]; renderSource: string } {
  const words: string[] = []
  let renderSource = ''
  let index = 0
  let atLineStart = true

  while (index < source.length) {
    if (atLineStart) {
      const rest = source.slice(index)
      const fenceMatch = /^ {0,3}(`{3,}|~{3,})/.exec(rest)

      if (fenceMatch) {
        const marker = fenceMatch[1]
        const lineBreak = rest.indexOf('\n')
        const headerEnd = lineBreak === -1 ? rest.length : lineBreak + 1
        const bodyStart = index + headerEnd
        const closePattern = new RegExp(`^ {0,3}${marker[0]}{${marker.length},}[ \\t]*$`, 'm')
        const closeMatch = closePattern.exec(source.slice(bodyStart))
        const blockEnd = closeMatch ? bodyStart + closeMatch.index + closeMatch[0].length : source.length

        renderSource += source.slice(index, blockEnd)
        index = blockEnd
        atLineStart = blockEnd === 0 || source[blockEnd - 1] === '\n'
        continue
      }
    }

    const char = source[index]

    // 行内代码原样保留
    if (char === '`') {
      const runMatch = /^`+/.exec(source.slice(index))
      const run = runMatch ? runMatch[0] : '`'
      const closeIndex = source.indexOf(run, index + run.length)

      if (closeIndex !== -1) {
        const end = closeIndex + run.length
        renderSource += source.slice(index, end)
        index = end
        atLineStart = false
        continue
      }
    }

    // ***加粗斜体***：整体作为练习词
    if (char === '*' && source[index + 1] === '*' && source[index + 2] === '*') {
      const closeIndex = source.indexOf('***', index + 3)

      if (closeIndex !== -1) {
        const text = source.slice(index + 3, closeIndex)

        if (text.length > 0 && !text.includes('\n')) {
          words.push(text)
          renderSource += placeholderOf(words.length - 1)
          index = closeIndex + 3
          atLineStart = false
          continue
        }
      }
    }

    // **加粗**：内容即练习词
    if (char === '*' && source[index + 1] === '*' && source[index + 2] !== '*') {
      const closeIndex = source.indexOf('**', index + 2)

      if (closeIndex !== -1) {
        const text = source.slice(index + 2, closeIndex)
        const isClosedProperly = source[closeIndex - 1] !== '*'
        const isSingleLine = !text.includes('\n')

        if (text.length > 0 && isClosedProperly && isSingleLine) {
          words.push(text)
          renderSource += placeholderOf(words.length - 1)
          index = closeIndex + 2
          atLineStart = false
          continue
        }
      }
    }

    renderSource += char
    index += 1
    atLineStart = char === '\n'
  }

  return { words, renderSource }
}

/**
 * 把整段 Markdown 解析成单元列表（包含没有练习词的单元）。
 */
export function parseMarkdownUnits(input: string): ParsedMarkdownUnit[] {
  return splitMarkdownUnits(input).map((source) => ({ source, ...extractPracticeWords(source) }))
}

/**
 * 只保留有练习词的单元，并把所有练习词按顺序拍平。
 */
export function flattenPracticeWords(units: ParsedMarkdownUnit[]): MarkdownPracticeWord[] {
  const words: MarkdownPracticeWord[] = []

  units.forEach((unit, unitIndex) => {
    unit.words.forEach((text, boldIndex) => {
      words.push({ text, unitIndex, boldIndex })
    })
  })

  return words
}

/**
 * 把单元里除 targetIndex 外的练习词去标记，只保留目标词的 **...**。
 * 代码块、行内代码原样保留（复用 extractPracticeWords 的解析结果）。
 */
export function buildSinglePracticeWordSource(source: string, targetIndex: number): string | null {
  const { words, renderSource } = extractPracticeWords(source)
  if (targetIndex < 0 || targetIndex >= words.length) return null

  const regex = createPlaceholderRegExp()
  let result = ''
  let lastIndex = 0
  let match: RegExpExecArray | null = regex.exec(renderSource)

  while (match) {
    const index = Number(match[1])
    result += renderSource.slice(lastIndex, match.index)
    result += index === targetIndex ? `**${words[index]}**` : words[index]
    lastIndex = match.index + match[0].length
    match = regex.exec(renderSource)
  }

  result += renderSource.slice(lastIndex)
  return result
}
