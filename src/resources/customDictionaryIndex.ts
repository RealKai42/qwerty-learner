import type { Dictionary, DictionarySection, LanguageCategoryType, LanguageType } from '@/typings'
import { isCustomDictId } from '@/utils/db/custom-dict-db'

/** The scheme of the `url` of a dictionary whose words are in this browser instead of on the site. */
export const CUSTOM_URL = 'custom:'
export const INDEX_KEY = 'customDictIndex'

/** What the pages need to know about a dictionary of the user before its words are read. */
export type CustomDictEntry = {
  id: string
  name: string
  description: string
  language: LanguageType
  languageCategory: LanguageCategoryType
  /** How many words each chapter has. A chapter keeps its number when words are removed. */
  chapterLengths: number[]
  chapterNames?: Record<number, string>
  /** In milliseconds. The dictionary is not offered any more, but its records can still say what they are about. */
  deletedAt?: number
}

export function toDictionary(entry: CustomDictEntry): Dictionary {
  let start = 0
  const sections: DictionarySection[] = entry.chapterLengths.map((length, index) => {
    const section = { name: entry.chapterNames?.[index] ?? '', start, end: start + length }
    start += length
    return section
  })
  return {
    id: entry.id,
    name: entry.name,
    description: entry.description,
    category: '我的词库',
    tags: [],
    url: CUSTOM_URL + entry.id,
    length: start,
    language: entry.language,
    languageCategory: entry.languageCategory,
    chapterCount: sections.length,
    sections,
  }
}

/** The copy in localStorage. The pages look dictionaries up while they render, and cannot wait for the database. */
export function readIndex(): CustomDictEntry[] {
  try {
    const value = JSON.parse(localStorage.getItem(INDEX_KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((entry) => isCustomDictId(entry?.id) && Array.isArray(entry.chapterLengths)) : []
  } catch {
    return []
  }
}

/** Puts the dictionaries of the user among the ones of the site, and takes out the ones that are gone. */
export function register(map: Record<string, Dictionary>, entries: CustomDictEntry[]) {
  Object.keys(map).forEach((id) => isCustomDictId(id) && delete map[id])
  entries.forEach((entry) => (map[entry.id] = toDictionary(entry)))
}
