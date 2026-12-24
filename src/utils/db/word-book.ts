import type { IWordBookEntry } from './record'
import i18n from '@/i18n'
import { showNotice } from '@/store/noticeAtom'
import type { Dictionary, LanguageType, Word } from '@/typings'
import { getAllSpellings, getCurrentSpelling } from '@/utils/renamedWords'
import type { Table } from 'dexie'
import Dexie from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback } from 'react'

/**
 * Not a table of RecordDB. A new version of that database could not be opened
 * by the previous release, so a rollback, or a tab left open during the update,
 * would lose practice records.
 */
class WordBookDB extends Dexie {
  words!: Table<IWordBookEntry, [string, string, string]>

  constructor() {
    super('WordBookDB')
    this.version(1).stores({ words: '[language+name+notation],addedAt' })
  }
}

export const wordBookDB = new WordBookDB()

// The same word from two dictionaries is one entry. Romaji spells homophones
// alike, so the notation is part of the key: "hana" is both 花 and 鼻.
export function entryKey(language: LanguageType, word: Word): [LanguageType, string, string] {
  return [language, word.name, word.notation ?? '']
}

type WordTable = Table<IWordBookEntry, [string, string, string]>

/** Its own key comes first. The others are from before its spelling was corrected. */
const getAllKeys = (language: LanguageType, word: Word) =>
  getAllSpellings(word).map((spelling) => entryKey(language, { ...word, ...spelling }))

/** Another word can have the old spelling of this one as its own. */
function isEntryOf(entry: IWordBookEntry, language: LanguageType, ownKey: string): boolean {
  return [entry, { ...entry, ...getCurrentSpelling(entry.dict, entry) }].some((saved) => String(entryKey(language, saved)) === ownKey)
}

/** The entries of a word: its own, and the ones from before its spelling was corrected. They stay as they were saved. */
export async function findEntries(table: WordTable, language: LanguageType, word: Word): Promise<IWordBookEntry[]> {
  const keys = getAllKeys(language, word)
  const entries = await table.bulkGet(keys)
  return entries.filter((entry): entry is IWordBookEntry => !!entry && isEntryOf(entry, language, String(keys[0])))
}

/** Removes a word, and returns its entries, to put them back as they were. */
export async function removeEntries(table: WordTable, language: LanguageType, word: Word): Promise<IWordBookEntry[]> {
  return table.db.transaction('rw', table, async () => {
    const entries = await findEntries(table, language, word)
    await table.bulkDelete(entries.map((entry) => entryKey(language, entry)))
    return entries
  })
}

/** The entries with the current spellings, in the same order. A word that was saved in both spellings is there once. */
export function toCurrentEntries(entries: IWordBookEntry[]): IWordBookEntry[] {
  const names = new Set(entries.map((entry) => JSON.stringify(entryKey(entry.language, entry))))
  return entries.flatMap((entry) => {
    const renamed = { ...entry, ...getCurrentSpelling(entry.dict, entry) }
    if (renamed.name === entry.name && renamed.notation === entry.notation) return entry
    const key = JSON.stringify(entryKey(entry.language, renamed))
    if (names.has(key)) return []
    names.add(key)
    return renamed
  })
}

// useLiveQuery throws a failed query while rendering, which would blank the
// whole page. Some browsers block storage, so a failure must stay in here.
export async function orFallback<T, F>(query: () => Promise<T>, fallback: F): Promise<T | F> {
  try {
    return await query()
  } catch (error) {
    console.error('读取单词列表时出错：', error)
    return fallback
  }
}

type WordSource = Pick<Dictionary, 'id' | 'language' | 'languageCategory'>

export function toEntry(word: Word, { id, language, languageCategory }: WordSource): IWordBookEntry {
  return {
    name: word.name,
    notation: word.notation ?? '',
    trans: word.trans,
    usphone: word.usphone ?? '',
    ukphone: word.ukphone ?? '',
    language,
    languageCategory,
    dict: id,
    addedAt: Date.now(),
  }
}

/** The saved words, latest first. `undefined` while they load, `null` when they can't be read. */
export function useWordBook(): IWordBookEntry[] | null | undefined {
  return useLiveQuery(
    () => orFallback(async () => toCurrentEntries(await wordBookDB.words.orderBy('addedAt').reverse().toArray()), null),
    [],
  )
}

export function useIsInWordBook(word: Word, language: LanguageType): boolean {
  const { name, notation } = word
  return useLiveQuery(
    () => orFallback(async () => (await findEntries(wordBookDB.words, language, word)).length > 0, false),
    [name, notation, language],
    false,
  )
}

/** The saved ones among the words, with one query for all of them. */
export function useWordsInWordBook(words: Word[], language: LanguageType): ReadonlySet<Word> {
  return useLiveQuery(
    () =>
      orFallback(async () => {
        const keys = words.map((word) => getAllKeys(language, word))
        const entries = await wordBookDB.words.bulkGet(keys.flat())
        let start = 0
        return new Set(
          words.filter((_, index) => {
            const own = entries.slice(start, (start += keys[index].length))
            return own.some((entry) => entry && isEntryOf(entry, language, String(keys[index][0])))
          }),
        )
      }, NO_WORDS),
    [words, language],
    NO_WORDS,
  )
}

const NO_WORDS: ReadonlySet<Word> = new Set()

export function useToggleWordBook(word: Word, source: WordSource) {
  const { id, language, languageCategory } = source

  return useCallback(async () => {
    try {
      // One transaction, so two quick presses add and then remove the word.
      await wordBookDB.transaction('rw', wordBookDB.words, async () => {
        if ((await removeEntries(wordBookDB.words, language, word)).length > 0) return
        await wordBookDB.words.add(toEntry(word, { id, language, languageCategory }))
      })
    } catch (error) {
      console.error('更新生词本时出错：', error)
      showNotice(i18n.t('wordBook.saveFailed'))
    }
  }, [word, id, language, languageCategory])
}

export const removeFromWordBook = (entry: IWordBookEntry) => removeEntries(wordBookDB.words, entry.language, entry)

/** Puts a removed word back at its old place in the list. */
export async function restoreToWordBook(entries: IWordBookEntry[]) {
  await wordBookDB.words.bulkPut(entries)
}

/** Adds the words that are not in the list yet, and returns them. The others stay as they are. */
export async function addMissingWords(table: WordTable, entries: IWordBookEntry[]) {
  return table.db.transaction('rw', table, async () => {
    const keys = new Set((await table.toCollection().primaryKeys()).map((key) => JSON.stringify(key)))
    const missing = entries.filter((entry) => {
      const key = JSON.stringify(entryKey(entry.language, entry))
      if (keys.has(key)) return false
      keys.add(key)
      return true
    })
    await table.bulkAdd(missing)
    return missing
  })
}

/** Takes added words away again, except for the ones that the user has removed and saved anew. */
export async function removeAddedWords(table: WordTable, entries: IWordBookEntry[]) {
  await table.db.transaction('rw', table, async () => {
    const keys = entries.map((entry) => entryKey(entry.language, entry))
    const current = await table.bulkGet(keys)
    await table.bulkDelete(keys.filter((_, index) => current[index]?.addedAt === entries[index].addedAt))
  })
}
