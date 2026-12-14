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
import { splitSentences } from '../../core/practice/sentence'
import { parseMarkdownUnitDirectives } from '@/core/markdown/directives'
import type { MdReadMode } from '@/core/markdown/directives'
import { stripFencedCodeBlocks } from '@/core/markdown/fences'

export type { MdReadMode } from '@/core/markdown/directives'
export { parseMarkdownUnitDirectives } from '@/core/markdown/directives'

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
  /** 代码块 // 注释但翻译行缺失/不在末尾时的导入警告 */
  translationWarning?: string | null
  /** 单元默认朗读范围；缺省 all */
  readMode?: MdReadMode
  /** @read 指令格式错误等警告 */
  directiveWarning?: string | null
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
export function extractPracticeWords(source: string): { words: string[]; renderSource: string; tipaIndexes: number[] } {
  const words: string[] = []
  const tipaIndexes: number[] = []
  let renderSource = ''
  let index = 0
  let atLineStart = true

  while (index < source.length) {
    if (atLineStart) {
      const rest = source.slice(index)
      const fenceMatch = /^ {0,3}(`{3,}|~{3,})[ \t]*([^\s`]*)/.exec(rest)

      if (fenceMatch) {
        const marker = fenceMatch[1]
        const info = fenceMatch[2] ?? ''
        const lineBreak = rest.indexOf('\n')
        const headerEnd = lineBreak === -1 ? rest.length : lineBreak + 1
        const bodyStart = index + headerEnd
        const closePattern = new RegExp(`^ {0,3}${marker[0]}{${marker.length},}[ \\t]*$`, 'm')
        const closeMatch = closePattern.exec(source.slice(bodyStart))
        const blockEnd = closeMatch ? bodyStart + closeMatch.index + closeMatch[0].length : source.length

        // @tipa 代码块：每行一个 TIPA 短输入，作为练习 token；渲染源保留代码块
        if (info === '@tipa' || info === 'tipa') {
          const bodyEnd = closeMatch ? bodyStart + closeMatch.index : source.length
          for (const line of source.slice(bodyStart, bodyEnd).split('\n')) {
            const rawToken = line.trim()
            if (!rawToken || rawToken.startsWith('#')) continue
            // 支持 IPA 习惯写法：["pEnsl]；方括号只用于展示，练习 token 仍是宏本身。
            const bracketMatch = /^\[(.*)\]$/.exec(rawToken)
            const token = bracketMatch ? bracketMatch[1].trim() : rawToken
            if (token) {
              words.push(token)
              tipaIndexes.push(words.length - 1)
            }
          }
        } else if (info === '@phrase' || info === 'phrase') {
          // @phrase 代码块：每行一个短语/搭配，作为练习 token；代码块不进入正文展示。
          const bodyEnd = closeMatch ? bodyStart + closeMatch.index : source.length
          for (const line of source.slice(bodyStart, bodyEnd).split('\n')) {
            const token = line.trim()
            if (token && !token.startsWith('#')) words.push(token)
          }
        }

        // @phrase 的代码块只是练习 token 的载体；目标短语由大字区展示，
        // 不在正文里重复渲染 @phrase 标题。
        renderSource += info === '@phrase' || info === 'phrase' ? '' : source.slice(index, blockEnd)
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

  return { words, renderSource, tipaIndexes }
}

/**
 * 把整段 Markdown 解析成单元列表（包含没有练习词的单元）。
 */
export function parseMarkdownUnits(input: string): ParsedMarkdownUnit[] {
  return splitMarkdownUnits(input).map((rawSource) => {
    const directive = parseMarkdownUnitDirectives(rawSource)
    const source = directive.body
    return {
      source,
      ...extractPracticeWords(source),
      translationWarning: parseUnitTranslation(source).warning,
      readMode: directive.readMode,
      directiveWarning: directive.warning,
    }
  })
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
export type UnitTranslationParse = {
  body: string
  translation: string | null
  translations: string[]
  translationLine: string | null
  translationLines: string[]
  redirects: Record<string, string>
  warning: string | null
}

const TRANSLATION_RULE_AT_END = /@((?:\\.|[^@;:])+):((?:\\.|[^@;])+);$/

/** 解析翻译行尾部的 @word:sense; 规则；支持 \@ 转义，重复词以最后一条为准 */
function parseRedirectRules(raw: string): { translation: string; redirects: Record<string, string> } {
  const redirects: Record<string, string> = {}
  let text = raw

  for (;;) {
    const match = TRANSLATION_RULE_AT_END.exec(text)
    if (!match) break

    const word = match[1].replace(/\\@/g, '@').trim()
    const sense = match[2].replace(/\\@/g, '@').trim()
    if (!word || !sense) break

    const key = word.toLowerCase()
    if (!(key in redirects)) redirects[key] = sense
    text = text.slice(0, text.length - match[0].length)
  }

  return { translation: text.replace(/\\@/g, '@').trim(), redirects }
}

/**
 * 解析单元译文：
 * - 只认 unit 末尾连续的顶层 // 行，构成多行译文块；
 * - 第 N 行对应第 N 个例句；空译文写 //；
 * - 译文块中不允许空行或其他有效行；
 * - 行尾连续的 @word:sense; 是重定向规则，不参与展示；
 * - 代码块内的 // 不算。
 */
export function parseUnitTranslation(source: string): UnitTranslationParse {
  const normalized = source
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .trimEnd()
  const lines = normalized.split('\n')
  const codeLines = new Set<number>()
  let fence: string | null = null
  let hasCodeBlockComment = false

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    const fenceMatch = matchFence(line)

    if (fence) {
      codeLines.add(index)
      if (line.includes('//')) hasCodeBlockComment = true
      if (fenceMatch && fenceMatch[0] === fence[0] && fenceMatch.length >= fence.length) {
        fence = null
      }
      continue
    }

    if (fenceMatch) {
      fence = fenceMatch
      codeLines.add(index)
    }
  }

  let blockStart = lines.length
  while (blockStart > 0) {
    const index = blockStart - 1
    if (codeLines.has(index)) break
    if (!lines[index].trimStart().startsWith('//')) break
    blockStart -= 1
  }

  const hasTranslationBlock = blockStart < lines.length
  if (!hasTranslationBlock) {
    return {
      body: normalized,
      translation: null,
      translations: [],
      translationLine: null,
      translationLines: [],
      redirects: {},
      warning: hasCodeBlockComment
        ? '代码块包含 // 注释，但末尾没有顶层 // 翻译行；行为不可控，导入会继续。建议在末尾补一行 //（可留空）。'
        : null,
    }
  }

  const translationLines = lines.slice(blockStart)
  const translations: string[] = []
  const redirects: Record<string, string> = {}
  for (const line of translationLines) {
    const parsed = parseRedirectRules(line.trimStart().slice(2))
    translations.push(parsed.translation)
    for (const [word, sense] of Object.entries(parsed.redirects)) {
      if (!(word in redirects)) redirects[word] = sense
    }
  }

  const body = lines.slice(0, blockStart).join('\n').trimEnd()
  const bodyLines = body.split('\n')
  const strayComment = bodyLines.some((line, index) => !codeLines.has(index) && line.trimStart().startsWith('//'))
  const warning = strayComment ? '译文块必须紧贴 unit 末尾；正文中仍有顶层 // 行，导入会继续，但该行不会被当作译文。' : null

  return {
    body,
    translation: translations[0] ?? null,
    translations,
    translationLine: translationLines[translationLines.length - 1],
    translationLines,
    redirects,
    warning,
  }
}
/** 兼容旧调用：只取 body 与原始翻译行 */
export function splitUnitTranslation(source: string): { body: string; translationLine: string | null } {
  const parsed = parseUnitTranslation(source)
  return { body: parsed.body, translationLine: parsed.translationLine }
}

function stripMarkdownForSpeech(input: string): string {
  return input
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+>]\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * 取目标词所在的那一句（排除最后一行 // 翻译），用于朗读。
 * 多句单元只读目标句；找不到目标占位符时退回第一句。
 */
export function resolveMdReadMode(source: string, override?: 'auto' | MdReadMode, unitReadMode?: MdReadMode): MdReadMode {
  if (override && override !== 'auto') return override
  return unitReadMode ?? parseMarkdownUnitDirectives(source).readMode
}

/**
 * 取目标词所在句（current）、第一句（first）或整个 unit（all）用于朗读。
 * 多句 unit 只替换占位符后朗读选中的句子；all 连续拼接，避免长停顿。
 */
export function buildTargetSentenceSpeech(source: string, targetIndex: number, readMode?: MdReadMode): string | null {
  const directive = parseMarkdownUnitDirectives(source)
  const { body } = parseUnitTranslation(directive.body)
  const { words, renderSource } = extractPracticeWords(body)
  if (words.length === 0) return null

  // 代码块是练习 token 的载体，不是朗读材料；必须在分句前移除，
  // 否则 @phrase / @tipa 的首行会被当成第一句读出来。
  const speechSource = stripFencedCodeBlocks(renderSource)
  const sentences = splitSentences(speechSource)
  const mode = readMode ?? directive.readMode
  let selected: string

  if (mode === 'all') {
    selected = sentences.join(' ') || speechSource
  } else if (mode === 'first') {
    selected = sentences[0] ?? speechSource
  } else {
    const targetPlaceholder = placeholderOf(targetIndex)
    selected = sentences.find((sentence) => sentence.includes(targetPlaceholder)) ?? sentences[0] ?? speechSource
  }

  let plain = selected
  words.forEach((word, index) => {
    plain = plain.split(placeholderOf(index)).join(word)
  })

  const speech = stripMarkdownForSpeech(plain)
  return speech.length > 0 ? speech : null
}
