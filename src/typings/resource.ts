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
  length: number
  language: LanguageType
  languageCategory: LanguageCategoryType
  // The chapters of the book. Without them, every 20 words are a chapter.
  chapters?: DictionaryChapter[]
  //override default pronunciation when not undefined
  defaultPronIndex?: number
  /** The only accent it is read with, for one that is not among those of its language, such as the one of Brazil. */
  accent?: PronunciationType
}

export type Dictionary = {
  id: string
  name: string
  description: string
  category: string
  tags: string[]
  url: string
  length: number
  language: LanguageType
  languageCategory: LanguageCategoryType
  // calculated in the store
  chapterCount: number
  sections?: DictionarySection[]
  //override default pronunciation when not undefined
  defaultPronIndex?: number
  /** The only accent it is read with, for one that is not among those of its language, such as the one of Brazil. */
  accent?: PronunciationType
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
