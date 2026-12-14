import { tokenizeSentence } from './sentence'

/**
 * 长句分块：目的不是「读得像说话」，而是**在用户记忆撑不住之前给一个停顿**。
 * 因此长度是硬约束（maxWords），边界质量是软偏好（分数）。
 *
 * 规则都是加分项，不是硬判定；固定短语会被保护为 0 分（不可切）。
 */

export type ChunkOptions = {
  /** 每块最少词数（避免切得太碎），默认 3 */
  minWords?: number
  /** 每块最多词数（记忆上限），默认 7 */
  maxWords?: number
}

export type Chunk = {
  text: string
  /** 在句子中的字符区间 */
  start: number
  end: number
  wordCount: number
}

const PUNCTUATION_END = new Set([',', ';', ':', '—', '–', '，', '；', '：'])

const CONJUNCTIONS = new Set([
  'and',
  'but',
  'or',
  'so',
  'because',
  'although',
  'though',
  'while',
  'whereas',
  'if',
  'unless',
  'since',
  'when',
  'yet',
  'nor',
])

const WH_WORDS = new Set([
  'who',
  'whom',
  'whose',
  'which',
  'that',
  'when',
  'where',
  'why',
  'how',
  'whether',
  'what',
  'whatever',
  'whoever',
  'whichever',
  'whenever',
  'wherever',
])

/** 切在这些词后面会很别扭（只在长度兜底时可能发生） */
/** 新分句常见的起始代词 */
const SUBJECT_PRONOUNS = new Set(['he', 'she', 'it', 'they', 'we', 'i', 'you'])

/** 冠词 / 限定词 */
const DETERMINERS = new Set([
  'the',
  'a',
  'an',
  'this',
  'these',
  'those',
  'my',
  'your',
  'his',
  'her',
  'its',
  'our',
  'their',
  'some',
  'any',
  'no',
  'every',
  'each',
  'another',
])

/** 常见介词：断在它们之前通常是安全的短语边界 */
const PREPOSITIONS = new Set([
  'in',
  'on',
  'at',
  'for',
  'with',
  'by',
  'from',
  'of',
  'about',
  'over',
  'under',
  'after',
  'before',
  'during',
  'without',
  'through',
  'across',
  'into',
  'onto',
  'upon',
  'between',
  'among',
  'against',
  'around',
  'behind',
  'beyond',
  'despite',
  'except',
  'inside',
  'outside',
  'toward',
  'towards',
  'within',
  'like',
])

const DONT_END_WITH = new Set([
  'the',
  'a',
  'an',
  'of',
  'to',
  'in',
  'on',
  'at',
  'for',
  'with',
  'by',
  'from',
  'into',
  'onto',
  'about',
  'over',
  'under',
  'between',
  'and',
  'or',
  'but',
  'as',
  'than',
  'that',
  // 助动词/系动词：断在它们后面会把谓语拆开
  'is',
  'are',
  'was',
  'were',
  'am',
  'be',
  'been',
  'being',
  'has',
  'have',
  'had',
  'do',
  'does',
  'did',
  'will',
  'would',
  'shall',
  'should',
  'can',
  'could',
  'may',
  'might',
  'must',
  'not',
  'very',
  'too',
  'like',
])

/** 固定短语：断点落在短语内部时禁止切分 */
const PROTECTED_FRAMES: string[][] = [
  ['in', 'fact'],
  ['of', 'course'],
  ['at', 'least'],
  ['at', 'all'],
  ['by', 'the', 'way'],
  ['in', 'front', 'of'],
  ['as', 'soon', 'as'],
  ['no', 'matter'],
  ['in', 'order', 'to'],
  ['used', 'to'],
  ['have', 'to'],
  ['has', 'to'],
  ['had', 'to'],
  ['going', 'to'],
  ['a', 'lot', 'of'],
  ['kind', 'of'],
  ['sort', 'of'],
  ['as', 'well', 'as'],
  ['rather', 'than'],
  ['such', 'as'],
  ['more', 'than'],
  ['less', 'than'],
  ['what', 'if'],
  ['even', 'if'],
  ['as', 'if'],
  ['whether', 'or', 'not'],
  ['according', 'to'],
  ['because', 'of'],
  ['due', 'to'],
  ['instead', 'of'],
  ['in', 'spite', 'of'],
  ['look', 'forward', 'to'],
  ['so', 'that'],
  ['in', 'case'],
  ['on', 'behalf', 'of'],
]

/** 词（去掉首尾标点后的形式），用于匹配词表 */
function bareWord(text: string): string {
  return text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase()
}

function endsWithPunctuation(text: string): boolean {
  const last = text.trim().slice(-1)
  return PUNCTUATION_END.has(last)
}

/** 标记被固定短语覆盖的边界：boundaries[i] 表示「第 i-1 与第 i 个词之间」不可切 */
function protectedBoundaries(words: string[]): boolean[] {
  const protectedFlags = new Array(words.length).fill(false)

  for (const frame of PROTECTED_FRAMES) {
    const first = frame[0]
    for (let start = 0; start + frame.length <= words.length; start++) {
      if (words[start] !== first) continue

      let matched = true
      for (let offset = 1; offset < frame.length; offset++) {
        if (words[start + offset] !== frame[offset]) {
          matched = false
          break
        }
      }
      if (!matched) continue

      // 短语内部的每个边界都保护起来（start+1 ... start+len-1）
      for (let boundary = start + 1; boundary < start + frame.length; boundary++) {
        protectedFlags[boundary] = true
      }
    }
  }

  return protectedFlags
}

/**
 * 把一句话切成长度受限的块。
 * 只有超过 maxWords 才会切；短句原样返回一块。
 */
export function splitIntoChunks(sentence: string, options: ChunkOptions = {}): Chunk[] {
  const minWords = Math.max(1, options.minWords ?? 3)
  const maxWords = Math.max(minWords, options.maxWords ?? 7)

  const tokens = tokenizeSentence(sentence)
  if (tokens.length === 0) return []

  const words = tokens.map((token) => bareWord(token.text))
  const protectedFlags = protectedBoundaries(words)

  /** boundary i = 第 i-1 个词与第 i 个词之间，i ∈ [1, tokens.length-1] */
  const score = (boundary: number): number => {
    if (boundary <= 0 || boundary >= tokens.length) return -1
    if (protectedFlags[boundary]) return 0

    const previous = tokens[boundary - 1]
    const next = tokens[boundary]

    if (endsWithPunctuation(previous.text)) return 100
    if (DONT_END_WITH.has(words[boundary - 1])) return 0
    // 不以介词结尾（避免 with | a smile 这类切法）
    if (PREPOSITIONS.has(words[boundary - 1])) return 0
    if (CONJUNCTIONS.has(words[boundary])) return 80
    if (WH_WORDS.has(words[boundary])) return 75
    // 代词开头通常是一个新分句
    if (SUBJECT_PRONOUNS.has(words[boundary])) return 55
    // 冠词 / 介词开头通常是新短语
    if (DETERMINERS.has(words[boundary]) || PREPOSITIONS.has(words[boundary])) return 45
    return 10
  }

  const chunks: Chunk[] = []
  const push = (from: number, to: number) => {
    const start = tokens[from].start
    const end = tokens[to - 1].end
    chunks.push({
      text: sentence.slice(start, end).trim(),
      start,
      end,
      wordCount: to - from,
    })
  }

  let cursor = 0
  while (cursor < tokens.length) {
    const remaining = tokens.length - cursor
    if (remaining <= maxWords) {
      push(cursor, tokens.length)
      break
    }

    const lower = cursor + 1
    const upper = Math.min(cursor + maxWords, tokens.length - 1)

    // 从后往前找：同分时优先更长的块（记忆减压优先）
    let bestBoundary = -1
    let bestScore = -1
    for (let boundary = upper; boundary >= lower; boundary--) {
      const current = score(boundary)
      const wordsInChunk = boundary - cursor
      // 标点：≥2 词即可切；其它边界：≥minWords
      if (current < 100 && wordsInChunk < minWords) continue
      if (current > bestScore) {
        bestScore = current
        bestBoundary = boundary
      }
    }

    if (bestBoundary === -1 || bestScore < 0) {
      // 兜底：硬切在长度上限
      bestBoundary = upper
    }

    push(cursor, bestBoundary)
    cursor = bestBoundary
  }

  return chunks
}
