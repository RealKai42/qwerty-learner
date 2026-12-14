export type SentenceRange = {
  /** 在段落内的起始偏移（含） */
  start: number
  /** 在段落内的结束偏移（不含） */
  end: number
  /** 去掉首尾空白后的句子文本（标点保留在句尾） */
  text: string
}

export type ReadingSentence = SentenceRange & {
  /** 段落下标（从 0 开始） */
  paragraphIndex: number
  /** 段落内句子下标（从 0 开始） */
  sentenceIndex: number
}

export type ReadingContext = {
  /** 新格式的 Markdown 单元源码：目标句在上，txt 上下文在下 */
  source: string
  /** 目标句（目标词已加粗） */
  targetSource: string
  /** 目标句之外的上下文句子，按文章顺序换行拼接 */
  contextSource: string
  /** 目标句（未加粗） */
  sentence: string
  /** 窗口内句子（按文章顺序） */
  window: ReadingSentence[]
  paragraphIndex: number
  sentenceIndex: number
  /** 该词在目标句中的第几次出现（从 0 开始） */
  occurrence: number
  /** 窗口字符数（用于调试与上限校验） */
  totalChars: number
}
