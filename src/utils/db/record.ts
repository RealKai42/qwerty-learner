import { getUTCUnixTimestamp } from '../index'
import type { LanguageCategoryType, LanguageType, Word, WordDictationType } from '@/typings'

/**
 * The chapter of what was typed in the extra practice of the missed words. It does not count as a practice of the chapter,
 * and like a review, which has the chapter -1, it is not a place to go back to.
 */
export const MISSED_PRACTICE_CHAPTER = -2

export interface IWordRecord {
  word: string
  timeStamp: number
  // 正常章节为 dictKey, 其他功能则为对应的类型
  dict: string
  // 用户可能是在 错题/其他类似组件中 进行的练习则为 null, start from 0
  chapter: number | null
  // 正确次数中输入每个字母的时间差，可以据此计算出总时间
  timing: number[]
  // 出错的次数
  wrongCount: number
  // 每个字母被错误输入成什么, index 为字母的索引, 数组内为错误的 e.key
  mistakes: LetterMistakes
  // 默写时看过答案。没有索引，不需要升级数据库版本，旧版本会忽略
  isPeeked?: boolean
  // 默写的方式，看着单词输入时没有。和 isPeeked 一样没有索引
  dictation?: WordDictationType
  // 听写：没有给释义，听着读音拼的，这时 dictation 是 hideAll。没有索引
  isListening?: boolean
  // 从单词出现到按下第一个字母（不论对错）的时间，单位为 ms。单词出现时还没开始练习，或者按键之前暂停过，就没有。没有索引
  firstKeyTime?: number
  // 第一次打错的时间，单位为 ms，没打错时没有。打错后就存下记录，打完时再改，靠它认出是同一次。没有索引
  startedAt?: number
  // 在手机上用屏幕键盘打的。拇指的落点和速度不能和十指打键盘的混在一起统计。没有索引
  isPhone?: boolean
}

/**
 * Two records with the same content are the same attempt. The dictionary and the chapter are left out: the site moves
 * mistakes that were filed under a review, and an older backup has them from before that. A record with a mistake is saved
 * before the end of the word and still changes, but not the time of its first mistake.
 */
export function getWordContent({ word, timeStamp, timing, wrongCount, startedAt }: Partial<IWordRecord>) {
  return JSON.stringify(startedAt === undefined ? [word, timeStamp, timing, wrongCount] : [word, startedAt])
}

export interface LetterMistakes {
  // 每个字母被错误输入成什么, index 为字母的索引, 数组内为错误的 e.key
  [index: number]: string[]
}

export class WordRecord implements IWordRecord {
  word: string
  timeStamp: number
  dict: string
  chapter: number | null
  timing: number[]
  wrongCount: number
  mistakes: LetterMistakes
  isPeeked?: boolean
  dictation?: WordDictationType
  isListening?: boolean
  firstKeyTime?: number
  isPhone?: boolean

  constructor(word: string, dict: string, chapter: number | null, timing: number[], wrongCount: number, mistakes: LetterMistakes) {
    this.word = word
    this.timeStamp = getUTCUnixTimestamp()
    this.dict = dict
    this.chapter = chapter
    this.timing = timing
    this.wrongCount = wrongCount
    this.mistakes = mistakes
  }

  get totalTime() {
    return this.timing.reduce((acc, curr) => acc + curr, 0)
  }
}

export interface IChapterRecord {
  // 正常章节为 dictKey, 其他功能则为对应的类型
  dict: string
  // 在错题场景中为 -1
  chapter: number | null
  timeStamp: number
  // 单位为 s，章节的记录没必要到毫秒级
  time: number
  // 正确按键次数，输对一个字母即记录
  correctCount: number
  // 错误的按键次数。 出错会清空整个输入，但只记录一次错误
  wrongCount: number
  // 用户输入的单词总数，可能会使用循环等功能使输入总数大于 20
  wordCount: number
  // 一次打对未犯错的单词列表, 可以和 wordNumber 对比得出出错的单词 indexes
  correctWordIndexes: number[]
  // 章节总单词数
  wordNumber: number
  // 单词 record 的 id 列表
  wordRecordIds: number[]
  // 在手机上用屏幕键盘打的，和单词的记录一样。没有索引
  isPhone?: boolean
}

export class ChapterRecord implements IChapterRecord {
  dict: string
  chapter: number | null
  timeStamp: number
  time: number
  correctCount: number
  wrongCount: number
  wordCount: number
  correctWordIndexes: number[]
  wordNumber: number
  wordRecordIds: number[]
  isPhone?: boolean

  constructor(
    dict: string,
    chapter: number | null,
    time: number,
    correctCount: number,
    wrongCount: number,
    wordCount: number,
    correctWordIndexes: number[],
    wordNumber: number,
    wordRecordIds: number[],
  ) {
    this.dict = dict
    this.chapter = chapter
    this.timeStamp = getUTCUnixTimestamp()
    this.time = time
    this.correctCount = correctCount
    this.wrongCount = wrongCount
    this.wordCount = wordCount
    this.correctWordIndexes = correctWordIndexes
    this.wordNumber = wordNumber
    this.wordRecordIds = wordRecordIds
  }

  get wpm() {
    return Math.round((this.wordCount / this.time) * 60)
  }

  get inputAccuracy() {
    const total = this.correctCount + this.wrongCount
    return total > 0 ? Math.round((this.correctCount / total) * 100) : 0
  }

  get wordAccuracy() {
    return Math.round((this.correctWordIndexes.length / this.wordNumber) * 100)
  }
}

export interface IReviewRecord {
  id?: number
  dict: string
  // 当前练习进度
  index: number
  // 创建时间
  createTime: number
  // 是否已经完成
  isFinished: boolean
  // 单词列表, 根据复习算法生成和修改，可能会有重复值
  words: Word[]
  // 单词的练习顺序，元素是单词在 words 中的 index。和 index 一起保存，旧版本保存的复习没有这一项
  order?: number[]
  // 进度改过几次。同一次复习存在数据库和本地存储两处，次数多的那份更新。旧版本保存的复习没有这一项
  changes?: number
}

export class ReviewRecord implements IReviewRecord {
  id?: number
  dict: string
  index: number
  createTime: number
  isFinished: boolean
  words: Word[]
  order?: number[]
  changes?: number

  constructor(dict: string, words: Word[]) {
    this.dict = dict
    this.index = 0
    this.createTime = getUTCUnixTimestamp()
    this.words = words
    this.isFinished = false
  }
}

export interface IRevisionDictRecord {
  dict: string
  revisionIndex: number
  createdTime: number
}

export class RevisionDictRecord implements IRevisionDictRecord {
  dict: string
  revisionIndex: number
  createdTime: number

  constructor(dict: string, revisionIndex: number, createdTime: number) {
    this.dict = dict
    this.revisionIndex = revisionIndex
    this.createdTime = createdTime
  }
}

export interface IRevisionWordRecord {
  word: string
  timeStamp: number
  dict: string
  errorCount: number
}

export class RevisionWordRecord implements IRevisionWordRecord {
  word: string
  timeStamp: number
  dict: string
  errorCount: number

  constructor(word: string, dict: string, errorCount: number) {
    this.word = word
    this.timeStamp = getUTCUnixTimestamp()
    this.dict = dict
    this.errorCount = errorCount
  }
}

/** A word the user saved. It holds the whole word, because a dictionary can change or be removed later. */
export interface IWordBookEntry extends Word {
  // '' instead of a missing notation, because it is part of the key
  notation: string
  language: LanguageType
  languageCategory: LanguageCategoryType
  // the dictionary the word was saved from
  dict: string
  // 单位为 ms
  addedAt: number
}
