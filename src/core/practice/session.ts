import { buildSentence, findTokenAt, splitSentences, tokenWord } from './sentence'
import type { CurrentWord, InputResult, PracticeError, PracticeSentence, PracticeState } from './types'

export type SentencePracticeOptions = {
  /** 文档标识（字符串，便于脚本 / 导入文档复用） */
  documentId: string
  title?: string
  text: string
}

/** 大小写不敏感的单字符比较（标点、空格原样比较） */
function isSameChar(input: string, expected: string): boolean {
  return input.toLowerCase() === expected.toLowerCase()
}

/**
 * 长文本练习会话：一次只练一个句子，逐字符推进。
 *
 * 约定：
 * - 打错 → 错误计数 +1，光标回滚到**当前词的开头**（不回到句首）；
 * - 退格按词删除；
 * - 句子打完**不自动跳转**，由调用方决定何时调用 next()（方便展示完成态）。
 */
export class SentencePracticeSession {
  readonly documentId: string
  readonly title: string
  readonly sentences: PracticeSentence[]
  private state: PracticeState

  constructor(options: SentencePracticeOptions) {
    this.documentId = options.documentId
    this.title = options.title ?? ''
    this.sentences = splitSentences(options.text).map((text, index) => buildSentence(text, index))
    this.state = {
      sentenceIndex: 0,
      charIndex: 0,
      errors: 0,
      finished: this.sentences.length === 0,
    }
  }

  getState(): PracticeState {
    return { ...this.state }
  }

  getCurrentSentence(): PracticeSentence | undefined {
    return this.sentences[this.state.sentenceIndex]
  }

  getProgress(): { current: number; total: number } {
    return { current: this.state.sentenceIndex, total: this.sentences.length }
  }

  /** 光标所在的词（供「记入错题本」使用） */
  getCurrentWord(): CurrentWord | undefined {
    const sentence = this.sentences[this.state.sentenceIndex]
    if (!sentence) return undefined

    const token = findTokenAt(sentence.tokens, this.state.charIndex)
    if (!token) return undefined

    const word = tokenWord(token)
    return {
      word,
      sentence: sentence.text,
      wordIndex: sentence.tokens.indexOf(token),
      start: token.start,
      end: token.start + word.length,
    }
  }

  /** 输入一个字符；返回是否命中以及是否完成句子/全文 */
  input(char: string): InputResult {
    const state = this.state
    const sentence = this.sentences[state.sentenceIndex]

    if (state.finished || !sentence) {
      return { ok: true, finishedSentence: true, finishedAll: true }
    }

    if (state.charIndex >= sentence.text.length) {
      return {
        ok: true,
        finishedSentence: true,
        finishedAll: state.sentenceIndex >= this.sentences.length - 1,
      }
    }

    const expected = sentence.text.charAt(state.charIndex)

    if (isSameChar(char, expected)) {
      state.charIndex += 1
      const finishedSentence = state.charIndex >= sentence.text.length
      return {
        ok: true,
        finishedSentence,
        finishedAll: finishedSentence && state.sentenceIndex >= this.sentences.length - 1,
      }
    }

    const token = findTokenAt(sentence.tokens, state.charIndex)
    const error: PracticeError = {
      sentenceIndex: sentence.index,
      wordIndex: token ? sentence.tokens.indexOf(token) : 0,
      charIndex: state.charIndex,
      expected,
      actual: char,
      word: token ? tokenWord(token) : '',
      sentence: sentence.text,
    }

    state.errors += 1
    state.charIndex = token ? token.start : 0
    return { ok: false, error }
  }

  /** 退格：一次清空当前词；当前词已空时删除上一个词 */
  backspace(): void {
    const sentence = this.sentences[this.state.sentenceIndex]
    if (!sentence) return

    const token = findTokenAt(sentence.tokens, this.state.charIndex)
    if (!token) return

    if (this.state.charIndex > token.start) {
      this.state.charIndex = token.start
      return
    }

    const index = sentence.tokens.indexOf(token)
    const previous = index > 0 ? sentence.tokens[index - 1] : undefined
    this.state.charIndex = previous ? previous.start : 0
  }

  /** 跳到指定句子（用户自行定位用）；返回是否成功 */
  goTo(index: number): boolean {
    if (index < 0 || index >= this.sentences.length) return false

    this.state.sentenceIndex = index
    this.state.charIndex = 0
    this.state.finished = false
    return true
  }

  /** 进入下一句；已经是最后一句时标记完成 */
  next(): void {
    if (this.state.sentenceIndex >= this.sentences.length - 1) {
      this.state.finished = true
      return
    }

    this.state.sentenceIndex += 1
    this.state.charIndex = 0
  }
}
