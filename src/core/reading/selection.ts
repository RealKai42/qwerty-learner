const WORD_CHAR = /[A-Za-z0-9'\u2019-]/

/**
 * 拖选文本规范化：把选区两端扩到完整单词边界。
 * 用户拖选 "quic" 时得到 "quick"，避免把半截短语加入练习队列。
 */
export function snapSelectionToWordBoundary(text: string, start: number, phrase: string): { start: number; phrase: string } {
  let startIndex = Math.max(0, Math.min(text.length, start))
  let endIndex = Math.max(startIndex, Math.min(text.length, startIndex + phrase.length))

  while (startIndex > 0 && WORD_CHAR.test(text[startIndex - 1]) && WORD_CHAR.test(text[startIndex])) {
    startIndex -= 1
  }
  while (endIndex < text.length && WORD_CHAR.test(text[endIndex]) && WORD_CHAR.test(text[endIndex - 1])) {
    endIndex += 1
  }

  return { start: startIndex, phrase: text.slice(startIndex, endIndex).trim() }
}
