import type { IWordListItem } from '@/utils/db/word-list'
import type { WordListOverwriteEntry } from '@/utils/db/word-list'
import { extractPracticeWords, parseUnitTranslation } from '@/utils/markdown/parser'
import { parseMarkdownUnits } from '@/utils/markdown/parser'

export type OverwriteParseResult = {
  entries: WordListOverwriteEntry[]
  error?: string
}

function normalizeJsonEntry(raw: unknown): WordListOverwriteEntry | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Partial<IWordListItem>
  if (typeof item.word !== 'string' || typeof item.content !== 'string') return null
  return {
    word: item.word,
    content: item.content,
    kind: item.kind ?? 'word',
    data: item.data,
    markdown: item.markdown,
  }
}

/**
 * 解析覆盖追加输入：
 * - JSON：列表导出格式 `{ name, items }` 或直接数组；
 * - 其它：按 Markdown 单元解析，每条 unit 生成一条 markdown 条目。
 */
export function parseOverwriteInput(text: string): OverwriteParseResult {
  const trimmed = text.trim()
  if (!trimmed) return { entries: [], error: '内容为空' }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown
      const list = Array.isArray(parsed) ? parsed : (parsed as { items?: unknown }).items
      if (!Array.isArray(list)) return { entries: [], error: 'JSON 里没有 items 数组' }
      const entries = list.map(normalizeJsonEntry).filter((entry): entry is WordListOverwriteEntry => entry !== null)
      if (entries.length === 0) return { entries: [], error: 'JSON 里没有可用的 word/content 条目' }
      return { entries }
    } catch (error) {
      return { entries: [], error: error instanceof Error ? error.message : 'JSON 解析失败' }
    }
  }

  const units = parseMarkdownUnits(trimmed).filter((unit) => unit.words.length > 0)
  if (units.length === 0) return { entries: [], error: '没有解析到加粗练习词' }

  const entries = units.map((unit) => {
    const words = unit.words.length > 0 ? unit.words : extractPracticeWords(unit.source).words
    const parsed = parseUnitTranslation(unit.source)
    return {
      word: words.join(' · '),
      content: unit.source,
      kind: 'markdown' as const,
      markdown: { translation: parsed.translation, redirects: parsed.redirects },
    }
  })

  return { entries }
}

/** 覆盖追加用的 AI 提示词：要求输出应用可直接解析的 MD 单元 */
export function buildOverwritePrompt(listName?: string): string {
  const target = listName?.trim() ? `目标列表：${listName.trim()}\n\n` : ''
  return [
    '你是一个英语学习材料生成器。请把下面的内容整理成可用于「覆盖追加」的 Markdown。',
    '',
    '规则：',
    '1. 每个学习单元之间用一行 --- 分隔；',
    '2. 每个单元用 **单词** 标出要练习的词，其余文字作为上下文；',
    '3. 每个单元最后一行以 // 开头写中文译文；',
    '4. 需要给某个词单独释义时，在译文末尾追加 @单词:释义;；',
    '5. 只输出 Markdown 正文，不要解释，不要代码块围栏。',
    '6. TIPA 音标练习用 ```@tipa 代码块，每行一个未渲染的 TIPA 源，不要输出已渲染的 Unicode 音标。',
    '',
    target + '待整理内容：',
  ].join('\n')
}
