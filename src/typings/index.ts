import type { ChapterStats } from '@/pages/Typing/store/type'

export * from './resource'

export type PronunciationType =
  'us' | 'uk' | 'romaji' | 'zh' | 'ja' | 'de' | 'fr' | 'es' | 'it' | 'pt' | 'pt-br' | 'hapin' | 'kk' | 'id' | 'ko' | 'ru'
export type PhoneticType = 'us' | 'uk' | 'romaji' | 'zh' | 'ja' | 'de' | 'fr' | 'es' | 'it' | 'pt' | 'hapin' | 'kk' | 'id' | 'ko' | 'ru'
export type LanguageType = 'en' | 'romaji' | 'zh' | 'ja' | 'code' | 'de' | 'fr' | 'es' | 'it' | 'pt' | 'kk' | 'hapin' | 'id' | 'ko' | 'ru'
export type LanguageCategoryType = 'en' | 'ja' | 'de' | 'fr' | 'es' | 'it' | 'pt' | 'code' | 'kk' | 'id' | 'ko' | 'ru'

type Pronunciation2PhoneticMap = Record<PronunciationType, PhoneticType>

export const PRONUNCIATION_PHONETIC_MAP: Pronunciation2PhoneticMap = {
  us: 'us',
  uk: 'uk',
  romaji: 'romaji',
  zh: 'zh',
  ja: 'ja',
  de: 'de',
  fr: 'fr',
  es: 'es',
  it: 'it',
  pt: 'pt',
  'pt-br': 'pt',
  hapin: 'hapin',
  kk: 'kk',
  id: 'id',
  ko: 'ko',
  ru: 'ru',
}

export type Word = {
  name: string
  trans: string[]
  usphone: string
  ukphone: string
  /** How a Japanese or Kazakh word is written, and a Russian one with its stress. */
  notation?: string
  /** Only in a dictionary of the user, whose chapters keep their words when others come or go. */
  chapter?: number
}

export type WordExample = {
  en: string
  /** Japanese sentence for Japanese dictionaries (when set, `en` is empty). */
  ja?: string
  /** Non-English or code example text (when set, `en` is empty). */
  text?: string
  /** Language tag for `text` (e.g. 'de', 'ko', 'ru', 'id', 'kk', 'code'). */
  lang?: string
  zh: string
  /** How the word or phrase is written in the sentence (lowercase), or ordered parts when split. */
  form?: string | string[]
  /** Where the sentence comes from. Without it, the sentence is written by AI. */
  tatoeba?: {
    id: number
    author: string
    zhId: number
    zhAuthor: string
    /** Whether the sentence or its translation was changed here. */
    edited?: boolean
  }
  /** The entry of the Basic Korean Dictionary that the sentence comes from. Its Chinese is a translation by AI. */
  krdict?: { id: number; edited?: boolean }
}

/** Category of a memory/usage tip, chosen in priority order: spell > diff > split > use. */
export type WordNoteKind = 'spell' | 'diff' | 'split' | 'use'

/** AI-generated collocations and concise memory/usage tip for a word, loaded lazily from /notes/. */
export type WordNote = {
  /** High-frequency collocations: [expression, chinese]. */
  c?: [string, string][]
  /** Concise Chinese memory, etymology, or usage note. */
  m?: string
  /** What kind of help the note is: spelling and sound, a word that looks or means the same, the parts of the word, or its use. */
  k?: WordNoteKind
}

/** The examples of a dictionary by word. */
export type WordExamples = Record<string, WordExample | undefined>

/** One of the common meanings of a word, with a sentence of its own. Without `tatoeba`, the sentence is written by AI. */
export type WordSense = Pick<WordExample, 'en' | 'form' | 'tatoeba'> & { pos: string; zh: string; enZh: string }

/** The common meanings of the words of a dictionary, the most common one first. Words with only one are not there. */
export type WordSenses = Record<string, WordSense[] | undefined>

/** The AI collocations & memory notes of a dictionary by word. */
export type WordNotes = Record<string, WordNote | undefined>

export type WordWithIndex = Word & {
  // 在 chapter 中的原始索引
  index: number
}

export type InfoPanelType = 'donate' | 'vsc' | 'community' | 'redBook'

export type InfoPanelState = {
  [key in Exclude<InfoPanelType, 'donate'>]: boolean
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

/** 输入错误后的处理方式：清空重新输入，或保留输入由用户修改 */
export type ErrorHandleType = 'clear' | 'continue'

/** 上次练习到的位置 */
export type ChapterProgress = {
  dictId: string
  chapter: number
  /** 在 order 中的位置 */
  index: number
  /** 章节内单词的练习顺序，元素是单词在章节中的原始 index */
  order: number[]
  /** 章节的单词总数，包括跳过的熟词。旧版本保存的进度没有这一项，那时不会跳过单词 */
  chapterLength?: number
  /** 自己的词库：保存时章节里的全部单词，按原始 index 排列。用户加词、删词后靠它接着练 */
  names?: string[]
  /** 到目前为止的成绩 */
  stats?: ChapterStats
}
