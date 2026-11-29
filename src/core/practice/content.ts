import { extractPracticeWords, placeholderOf } from '../../utils/markdown/parser'

/**
 * 判断一段 Markdown 是否「只有一个加粗词、且没有其它可见正文」。
 * 这类单元按**单词卡**渲染（大字 + 释义/音标），而不是句子块。
 */
export function isPureWordContent(content: string): boolean {
  const { words, renderSource } = extractPracticeWords(content)
  if (words.length !== 1) return false
  return renderSource.trim() === placeholderOf(0)
}

/** 去掉加粗标记，还原成纯文本（列表管理页展示、导出用） */
export function toPlainText(content: string): string {
  const { words, renderSource } = extractPracticeWords(content)

  let plain = renderSource
  words.forEach((word, index) => {
    plain = plain.split(placeholderOf(index)).join(word)
  })

  return plain
}

/**
 * 在指定字符区间两侧插入 ** 标记。
 * 用位置而不是字符串替换：同一个句子里重复出现的词不会被标错位置。
 */
export function markRange(text: string, start: number, end: number): string {
  return `${text.slice(0, start)}**${text.slice(start, end)}**${text.slice(end)}`
}
