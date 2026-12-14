import type { Word, WordWithIndex } from '../../typings'
import type { IWordListItem } from '../../utils/db/word-list'
import { extractPracticeWords } from '../../utils/markdown/parser'
import { isPureWordContent } from './content'
import { getItemStats } from './item-stats'
import type { PracticeStatsMode } from './level'

/**
 * 把词单条目转换成练习词。
 * - 纯单词条目 → 普通 Word（WordPanel 走大字卡，带释义 / 音标）
 * - 句子条目 → 带 markdown 元数据的 Word（WordPanel 走 MarkdownUnit，整句渲染）
 * - 一个条目含多个练习 token 时会展开成多条练习词
 */
export function buildListPracticeWords(items: IWordListItem[], mode: PracticeStatsMode = 'typing'): WordWithIndex[] {
  const words: WordWithIndex[] = []

  items.forEach((item, itemIndex) => {
    const data: Word | undefined = item.data

    const entryStats = getItemStats(item, mode)

    if (isPureWordContent(item.content)) {
      words.push({
        name: item.word,
        trans: data?.trans ?? [],
        usphone: data?.usphone ?? '',
        ukphone: data?.ukphone ?? '',
        ...(data?.notation ? { notation: data.notation } : {}),
        index: words.length,
        entryId: item.id,
        entryStats,
      })
      return
    }

    const { words: tokens } = extractPracticeWords(item.content)

    tokens.forEach((token, boldIndex) => {
      words.push({
        name: token,
        trans: [],
        usphone: '',
        ukphone: '',
        index: words.length,
        entryId: item.id,
        entryStats,
        markdown: {
          unitIndex: itemIndex,
          boldIndex,
          boldCount: tokens.length,
          unitSource: item.content,
          unitWords: tokens,
        },
      })
    })
  })

  return words
}
