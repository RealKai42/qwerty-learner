import type { LanguageCategoryType, LanguageType, PronunciationType } from '.'

export type DictionaryChapter = {
  title: string
  length: number
}

/** A practice session inside a chapter of the book. */
export type DictionarySection = {
  name: string
  start: number
  end: number
}

export type DictionaryResource = {
  id: string
  name: string
  description: string
  category: string
  tags: string[]
  url: string
  /** The example sentences of the words, for the dictionaries that have them. */
  exampleUrl?: string
  length: number
  language: LanguageType
  languageCategory: LanguageCategoryType
  // The chapters of the book. Without them, every 20 words are a chapter.
  chapters?: DictionaryChapter[]
  //override default pronunciation when not undefined
  defaultPronIndex?: number
}

export type Dictionary = {
  id: string
  name: string
  description: string
  category: string
  tags: string[]
  url: string
  /** The example sentences of the words, for the dictionaries that have them. */
  exampleUrl?: string
  length: number
  language: LanguageType
  languageCategory: LanguageCategoryType
  // calculated in the store
  chapterCount: number
  sections?: DictionarySection[]
  //override default pronunciation when not undefined
  defaultPronIndex?: number
}

export type PronunciationConfig = {
  name: string
  pron: PronunciationType
}

export type LanguagePronunciationMapConfig = {
  defaultPronIndex: number
  pronunciation: PronunciationConfig[]
}

export type LanguagePronunciationMap = {
  [key in LanguageType]: LanguagePronunciationMapConfig
}

export type SoundResource = {
  key: string
  name: string
  filename: string
}
