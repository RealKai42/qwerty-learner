import type { Dictionary, DictionarySection, LanguageCategoryType, LanguageType } from '@/typings'
import { INDEX_KEY, isCustomDictId } from '@/utils/db/custom-dict-db'
import { safeStorage } from '@/utils/safeStorage'

export { INDEX_KEY }

/** The scheme of the `url` of a dictionary whose words are in this browser instead of on the site. */
export const CUSTOM_URL = 'custom:'
const WITH_REMOVED = '?all'

/** For looking up the word of a record: also has the words that the user has taken out of a dictionary since. */
export const toLookupUrl = (url: string) => (url.startsWith(CUSTOM_URL) ? url + WITH_REMOVED : url)

export function parseCustomUrl(url: string) {
  const isAll = url.endsWith(WITH_REMOVED)
  return { dictId: url.slice(CUSTOM_URL.length, isAll ? -WITH_REMOVED.length : undefined), isAll }
}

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
  /** Corrected spellings, from the old one to the one of now. The records keep the old one. */
  renamed?: Record<string, string>
  /** Words that the user has taken out. */
  removed?: string[]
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
    const value = JSON.parse(safeStorage.getItem(INDEX_KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((entry) => isCustomDictId(entry?.id) && Array.isArray(entry.chapterLengths)) : []
  } catch {
    return []
  }
}

// Maps, because a word can be "constructor", which every object has.
const details = new Map<string, { isDeleted: boolean; renamed: Map<string, string>; removed: Set<string> }>()
const oldNames = new Map<string, Set<string>>()

/** Puts the dictionaries of the user among the ones of the site, and takes out the ones that are gone. */
export function register(map: Record<string, Dictionary>, entries: CustomDictEntry[]) {
  Object.keys(map).forEach((id) => isCustomDictId(id) && delete map[id])
  entries.forEach((entry) => (map[entry.id] = toDictionary(entry)))
  details.clear()
  oldNames.clear()
  entries.forEach(({ id, deletedAt, renamed, removed }) => {
    const names = new Map(Object.entries(renamed ?? {}))
    details.set(id, { isDeleted: !!deletedAt, renamed: names, removed: new Set(removed) })
    names.forEach((name, oldName) => oldNames.set(name, (oldNames.get(name) ?? new Set()).add(oldName)))
  })
}

/** Whether the user has deleted this dictionary. It stays in the map, so that its records can say what they are about. */
export const isDeletedDict = (dictId: string) => !!details.get(dictId)?.isDeleted
/** Whether the user does not want to practice this word any more. */
export const isTakenOut = (dictId: string, name: string) => isDeletedDict(dictId) || !!details.get(dictId)?.removed.has(name)
/** The spelling of now, when the user has corrected the word. */
export const getCorrectedName = (dictId: string, name: string) => details.get(dictId)?.renamed.get(name)
/** The former spellings of a word in the dictionaries of the user. */
export const getFormerNames = (name: string) => Array.from(oldNames.get(name) ?? [])
export const isFormerName = (name: string) => Array.from(details.values()).some(({ renamed }) => renamed.has(name))
