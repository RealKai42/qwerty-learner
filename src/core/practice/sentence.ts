import type { PracticeSentence, PracticeToken } from './types'

/**
 * 句子分隔符：中英文句号、分号、叹号、问号，以及换行。
 * 分隔符会保留在句子末尾（练习时需要打出来）。
 */
const SENTENCE_SEPARATORS = ['.', ';', '!', '?', '。', '；', '！', '？', '\n']

export function isSentenceSeparator(char: string): boolean {
  return SENTENCE_SEPARATORS.indexOf(char) !== -1
}

/** 统一换行、把制表符/连续空格压成单个空格（换行保留，作为句子边界） */
export function normalizeText(input: string): string {
  return input.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ')
}

/** 句子内部空白归一（句子已经 trim，且不含换行） */
function normalizeSentence(sentence: string): string {
  return sentence.replace(/\s+/g, ' ').trim()
}

/**
 * 把整段文本切成句子。
 * - 连续的分隔符会归到同一句（`...` / `!?` 不会被拆成空句）；
 * - 空句子直接丢弃；
 * - 返回的句子已 trim、内部空白已归一。
 */
export function splitSentences(input: string): string[] {
  const text = normalizeText(input)
  const sentences: string[] = []
  let buffer = ''
  let index = 0

  while (index < text.length) {
    const char = text.charAt(index)
    buffer += char

    if (isSentenceSeparator(char)) {
      // 吃掉连续的分隔符（例如 "..." 或 "!?" 或 "。\n\n"）
      let next = index + 1
      while (next < text.length && isSentenceSeparator(text.charAt(next))) {
        buffer += text.charAt(next)
        next += 1
      }

      const sentence = normalizeSentence(buffer)
      if (sentence.length > 0) sentences.push(sentence)
      buffer = ''
      index = next
      continue
    }

    index += 1
  }

  const tail = normalizeSentence(buffer)
  if (tail.length > 0) sentences.push(tail)

  return sentences
}

/**
 * 句子切词。
 * 每个 token 包含「非空白字符 + 尾随空格」，这样：
 * - 打错空格时也属于当前 token，回滚会回到这个 token 的开头；
 * - 退格按 token 删除，和「退格以单词为单位」的约定一致。
 */
export function tokenizeSentence(sentence: string): PracticeToken[] {
  const tokens: PracticeToken[] = []
  const pattern = /\S+\s*/g
  let matched = pattern.exec(sentence)

  while (matched) {
    tokens.push({ text: matched[0], start: matched.index, end: matched.index + matched[0].length })
    matched = pattern.exec(sentence)
  }

  return tokens
}

/** 把句子包装成练习单元（含切词结果） */
export function buildSentence(sentence: string, index: number): PracticeSentence {
  return { index, text: sentence, tokens: tokenizeSentence(sentence) }
}

/** 找到字符下标所在的 token；越界时返回最后一个 token */
export function findTokenAt(tokens: PracticeToken[], charIndex: number): PracticeToken | undefined {
  if (tokens.length === 0) return undefined

  for (const token of tokens) {
    if (charIndex >= token.start && charIndex < token.end) return token
  }

  return tokens[tokens.length - 1]
}

/** token 去掉尾随空格后的词 */
export function tokenWord(token: PracticeToken): string {
  return token.text.replace(/\s+$/, '')
}
