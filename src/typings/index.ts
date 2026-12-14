import type { WordPracticeStats } from '@/core/practice/level'
import type { MdReadMode } from '@/utils/markdown/parser'

export * from './resource'

export type PronunciationType = 'us' | 'uk' | 'romaji' | 'zh' | 'ja' | 'de' | 'hapin' | 'kk' | 'id'
export type PhoneticType = 'us' | 'uk' | 'romaji' | 'zh' | 'ja' | 'de' | 'hapin' | 'kk' | 'id'
export type LanguageType = 'en' | 'romaji' | 'zh' | 'ja' | 'code' | 'de' | 'kk' | 'hapin' | 'id'
export type LanguageCategoryType = 'en' | 'ja' | 'de' | 'code' | 'kk' | 'id'

type Pronunciation2PhoneticMap = Record<PronunciationType, PhoneticType>

export const PRONUNCIATION_PHONETIC_MAP: Pronunciation2PhoneticMap = {
  us: 'us',
  uk: 'uk',
  romaji: 'romaji',
  zh: 'zh',
  ja: 'ja',
  de: 'de',
  hapin: 'hapin',
  kk: 'kk',
  id: 'id',
}

export type Word = {
  name: string
  trans: string[]
  usphone: string
  ukphone: string
  notation?: string
}

export type MarkdownWordMeta = {
  /** 所属单元在词单中的序号 */
  unitIndex: number
  /** 当前练习词在该单元内的序号 */
  boldIndex: number
  /** 该单元的练习词总数 */
  boldCount: number
  /** 单元原始 markdown 源码 */
  unitSource: string
  /** 该单元内的全部练习词，用于渲染未练习 / 已完成的加粗词 */
  unitWords: string[]
  /** 该 token 来自 @tipa 代码块：大小写敏感、跳过朗读 */
  isTipa?: boolean
  /** 单元默认朗读范围；缺省 all */
  readMode?: MdReadMode
}

export type WordWithIndex = Word & {
  // 在 chapter 中的原始索引
  index: number
  // Markdown 练习的单元上下文，普通词库练习时为 undefined
  markdown?: MarkdownWordMeta
  // 错词加练追加的副本，不计入本次统计
  retry?: boolean
  // 副本对应的原词索引，用于撤销错题时同步移除加练
  retrySourceIndex?: number
  // 词单练习：来源条目 id 与该条目的统计快照
  entryId?: number
  entryStats?: WordPracticeStats
}

export type MarkdownPracticeInfo = {
  listId: number
  name: string
}

export type InfoPanelType = 'donate' | 'vsc' | 'community' | 'redBook'

export type InfoPanelState = {
  [key in InfoPanelType]: boolean
}

export type LoopWordTimesOption = 1 | 3 | 5 | 8 | typeof Number.MAX_SAFE_INTEGER

export type WordDictationType = 'hideAll' | 'hideVowel' | 'hideConsonant' | 'randomHide'
/**
 * 标记用户是手动打开默写模式，还是通过点击 resultScreen 中的默写本章按钮打开的
 *
 * 预期行为是，在进入下一章节时，如果是手动打开的默写模式，则保持设定
 * 如果是通过点击 resultScreen 中的默写本章按钮打开的，则关闭默写模式
 */
export type WordDictationOpenBy = 'user' | 'auto'
