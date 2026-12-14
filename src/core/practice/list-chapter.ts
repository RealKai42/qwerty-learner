import { shouldIncludeWord } from './level'
import type { IWordListItem } from '@/utils/db/word-list'

export type ListChapterItem = Pick<IWordListItem, 'level' | 'streak' | 'correctCount' | 'rusty' | 'mastered'>

export type ListChapter<T extends ListChapterItem> = {
  index: number
  items: T[]
}

/**
 * 列表章节生成：
 * - 先按 shouldIncludeWord(stats, completedPractices) 过滤本周期该出现的条目；
 * - 再按 chapterLength 切章，保证每章尽量满 N 个，不会因跳过而少几个；
 * - 不跨列表借词；不足 N 时最后一章就是剩余数量。
 */
export function buildListChapters<T extends ListChapterItem>(
  items: T[],
  chapterLength: number,
  completedPractices: number,
  ignoreProficiency = false,
): ListChapter<T>[] {
  // 全量重练：无视熟练度/周期，旧版本行为
  const eligible = ignoreProficiency ? items : items.filter((item) => shouldIncludeWord(item, completedPractices))
  const size = Math.max(1, Math.floor(chapterLength) || 20)
  const chapters: ListChapter<T>[] = []

  for (let start = 0; start < eligible.length; start += size) {
    chapters.push({ index: chapters.length, items: eligible.slice(start, start + size) })
  }

  return chapters
}
