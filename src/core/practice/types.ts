/**
 * 长文本练习内核的类型定义。
 *
 * 内核是纯逻辑：不依赖 React / Dexie / jotai，可在任意环境（含单元测试）运行。
 */

export type PracticeToken = {
  /** 原始 token，包含尾随空格（句子中间的词会带上它，最后一个词没有） */
  text: string
  /** 在句子中的起始下标 */
  start: number
  /** 结束下标（不含） */
  end: number
}

export type PracticeSentence = {
  /** 句子在文档中的序号，从 0 开始 */
  index: number
  /** 句子原文（已 trim、内部空白已归一） */
  text: string
  /** 句子内的词 */
  tokens: PracticeToken[]
}

export type PracticeState = {
  sentenceIndex: number
  /** 当前句子内的字符下标 */
  charIndex: number
  /** 本次练习累计错误次数 */
  errors: number
  finished: boolean
}

export type PracticeError = {
  sentenceIndex: number
  wordIndex: number
  /** 出错时的字符下标（回滚前的位置） */
  charIndex: number
  expected: string
  actual: string
  /** 出错的词（不含尾随空格） */
  word: string
  /** 出错的完整句子 */
  sentence: string
}

export type InputResult = { ok: true; finishedSentence: boolean; finishedAll: boolean } | { ok: false; error: PracticeError }

export type CurrentWord = {
  /** 光标所在的词（不含尾随空格） */
  word: string
  sentence: string
  wordIndex: number
  /** 词在句子中的起始下标 */
  start: number
  /** 结束下标（不含），即 start + word.length */
  end: number
}
