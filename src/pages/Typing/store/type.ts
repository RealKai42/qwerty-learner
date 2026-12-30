import type { WordWithIndex } from '@/typings'
import type { LetterMistakes } from '@/utils/db/record'

export type ChapterData = {
  // warning: 因为有章节内随机的存在，所有记录 index 的场景都应该使用 WordWithIndex.index
  words: WordWithIndex[]
  // chapter index
  index: number
  // 输入的单词数
  wordCount: number
  // 输入正确的单词数
  correctCount: number
  // 输入错误的单词数
  wrongCount: number
  // 每个单词的输入记录
  userInputLogs: UserInputLog[]
  // 本章节用户输入的单词的 record id 列表
  wordRecordIds: number[]
}

export type UserInputLog = {
  // the index in ChapterData.words, not the index in WordWithIndex
  index: number
  correctCount: number
  wrongCount: number
  LetterMistakes: LetterMistakes
  /** Where the mistakes are in the word as the dictionary spells it. */
  wrongLetters?: number[]
  /** The answer was looked up during a dictation. */
  isPeeked?: boolean
  /** How long the user has thought about the word in a dictation, see `getThinkingTime`. */
  thinkingTime?: number
  /** The word was typed to its end, and not skipped. */
  isFinished?: boolean
}

export type TimerData = {
  time: number
  wpm: number
}

/** The results so far, kept with the progress so that a refresh does not lose them. */
export type ChapterStats = Pick<ChapterData, 'wordCount' | 'correctCount' | 'wrongCount' | 'userInputLogs' | 'wordRecordIds'> &
  Pick<TimerData, 'time'> &
  Partial<Pick<TypingState, 'isPhone'>>

export type WrongWordData = {
  name: string
  wrongCount: number
  wrongLetters: Array<{
    letter: string
    count: number
  }>
}

/** What came out of the words from earlier after a chapter. */
export type ChapterReview = Pick<ChapterData, 'words' | 'userInputLogs'>

export type TypingState = {
  /** Another number for each start of a chapter, also of the same one. A word that is saved late still belongs to its own. */
  practiceId: number
  chapterData: ChapterData
  timerData: TimerData
  isTyping: boolean
  /** The key that started practice. It can also be the letter that comes next. */
  startKey?: string
  isFinished: boolean
  isShowSkip: boolean
  isLoopSingleWord: boolean
  // 是否正在保存数据
  isSavingRecord: boolean
  /** A finished word stays on show before the next one. */
  isWordOnShow: boolean
  /** It comes once more after that. */
  willRepeatWord: boolean
  /** The chapter goes on after a refresh, and the results from before it are not known. */
  isMissingStats: boolean
  /** Some of the words were typed on the screen of a phone. */
  isPhone: boolean
  /** The finished chapter, while words from earlier are typed after it. Its results come once they are done. */
  reviewedChapter?: TypingState
  /** The words from earlier, once they are done. */
  review?: ChapterReview
  /** The last chapter was left for this one, which has not shown a word yet. */
  isGoingOn?: boolean
}
