import type { ReadingContext, ReadingSentence, SentenceRange } from './types'

/**
 * 阅读模式的句子/上下文内核（纯函数，无 DOM、无 DB）。
 *
 * 与长文本练习保持一致：句末标点 `. ; ! ? 。 ； ！ ？` 与换行都是句子边界。
 * 这里额外保留字符偏移，方便阅读视图把「点击位置」映射回句子与出现次序。
 */
const SENTENCE_SEPARATORS = ['.', ';', '!', '?', '。', '；', '！', '？', '\n']
const MAX_CONTEXT_CHARS = 600
const STAR_REPLACEMENT = '∗'

export function normalizeNewlines(text: string): string {
  return text.replace(/\r\n?/g, '\n')
}

function isSentenceSeparator(char: string): boolean {
  return SENTENCE_SEPARATORS.indexOf(char) !== -1
}

/** 按空行分段；段内换行保留 */
export function splitParagraphs(text: string): string[] {
  return normalizeNewlines(text)
    .split(/\n[ \t]*\n+/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0)
}

/** 把一段文本切成句子，保留每句在段落内的偏移 */
export function splitSentenceRanges(paragraph: string): SentenceRange[] {
  const text = normalizeNewlines(paragraph)
  const ranges: SentenceRange[] = []
  let start = 0
  let index = 0

  while (index < text.length) {
    if (!isSentenceSeparator(text.charAt(index))) {
      index += 1
      continue
    }

    // 连续的分隔符（"..." / "!?" / "。\n"）归到同一句
    let end = index + 1
    while (end < text.length && isSentenceSeparator(text.charAt(end))) end += 1

    const raw = text.slice(start, end)
    const trimmed = raw.trim()
    if (trimmed.length > 0) ranges.push({ start, end, text: trimmed })
    start = end
    while (start < text.length && /\s/.test(text.charAt(start))) start += 1
    index = start
  }

  if (start < text.length) {
    const raw = text.slice(start)
    const trimmed = raw.trim()
    if (trimmed.length > 0) ranges.push({ start, end: text.length, text: trimmed })
  }

  return ranges
}

/** 把全文拍平成带段落/句子下标的句子列表 */
export function flattenSentences(paragraphs: string[]): ReadingSentence[] {
  const sentences: ReadingSentence[] = []

  paragraphs.forEach((paragraph, paragraphIndex) => {
    splitSentenceRanges(paragraph).forEach((range, sentenceIndex) => {
      sentences.push({ ...range, paragraphIndex, sentenceIndex })
    })
  })

  return sentences
}

/** 上下文里的 `*` 转义，避免被 Markdown 解析成额外的练习词 */
export function escapeStars(text: string): string {
  return text.replace(/\*/g, STAR_REPLACEMENT)
}

/** 只给第 occurrence 次（从 0 开始）出现的词加 `**` */
export function boldNthOccurrence(sentence: string, word: string, occurrence: number): string {
  const text = escapeStars(sentence)
  if (!word) return text

  let from = 0
  let found = -1
  for (let k = 0; k <= occurrence; k++) {
    const index = text.indexOf(word, from)
    if (index < 0) break
    found = index
    from = index + word.length
  }

  if (found < 0) return text

  return `${text.slice(0, found)}**${word}**${text.slice(found + word.length)}`
}

/** 统计 offset 之前出现过多少次 word（用于从点击位置算 occurrence） */
export function countOccurrencesBefore(sentence: string, word: string, offset: number): number {
  if (!word) return 0

  const before = sentence.slice(0, Math.max(0, offset))
  let count = 0
  let from = 0
  let index = before.indexOf(word, from)
  while (index >= 0) {
    count += 1
    from = index + word.length
    index = before.indexOf(word, from)
  }

  return count
}

/**
 * 构造捕获单元：以目标句为中心，向前后交替扩展句子，
 * 总长不超过 maxChars；目标句中的目标词加粗，其余文本转义 `*`。
 */
export function buildReadingContext(
  paragraphs: string[],
  target: { paragraphIndex: number; sentenceIndex: number; word: string; occurrence: number },
  maxChars = MAX_CONTEXT_CHARS,
  ignoredParagraphs?: ReadonlySet<number>,
): ReadingContext | null {
  const sentences = flattenSentences(paragraphs).filter((sentence) => !ignoredParagraphs?.has(sentence.paragraphIndex))
  const targetIndex = sentences.findIndex(
    (sentence) => sentence.paragraphIndex === target.paragraphIndex && sentence.sentenceIndex === target.sentenceIndex,
  )
  if (targetIndex < 0) return null

  const current = sentences[targetIndex]
  let left = targetIndex
  let right = targetIndex
  let totalChars = current.text.length

  let changed = true
  while (changed) {
    changed = false

    const previous = sentences[left - 1]
    if (previous && totalChars + previous.text.length + 1 <= maxChars) {
      left -= 1
      totalChars += previous.text.length + 1
      changed = true
    }

    const next = sentences[right + 1]
    if (next && totalChars + next.text.length + 1 <= maxChars) {
      right += 1
      totalChars += next.text.length + 1
      changed = true
    }
  }

  const window = sentences.slice(left, right + 1)
  const targetSource = boldNthOccurrence(current.text, target.word, target.occurrence)
  const contextSource = window.map((sentence) => escapeStars(sentence.text)).join('\n')
  const contextBlock = contextSource ? `\n\n\`\`\`txt\n${contextSource}\n\`\`\`` : ''

  return {
    source: `${targetSource}${contextBlock}`,
    targetSource,
    contextSource,
    sentence: current.text,
    window,
    paragraphIndex: target.paragraphIndex,
    sentenceIndex: target.sentenceIndex,
    occurrence: target.occurrence,
    totalChars,
  }
}

/** 点击位置 → 句子下标 + 句内出现次序（offset 是段落内偏移） */
export function locateWord(
  paragraph: string,
  offset: number,
  word: string,
): { sentenceIndex: number; occurrence: number; sentenceStart: number } | null {
  const ranges = splitSentenceRanges(paragraph)

  for (let index = 0; index < ranges.length; index++) {
    const range = ranges[index]
    if (offset >= range.start && offset < range.end) {
      return {
        sentenceIndex: index,
        occurrence: countOccurrencesBefore(range.text, word, offset - range.start),
        sentenceStart: range.start,
      }
    }
  }

  return null
}
