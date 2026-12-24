import type { IWordBookEntry } from './record'
import i18n from '@/i18n'
import type { Dictionary, LanguageType, Word } from '@/typings'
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
  return useLiveQuery(() => orFallback(() => wordBookDB.words.orderBy('addedAt').reverse().toArray(), null), [])
}

export function useIsInWordBook(word: Word, language: LanguageType): boolean {
  const { name, notation } = word
  return useLiveQuery(
    () => orFallback(async () => Boolean(await wordBookDB.words.get(entryKey(language, word))), false),
    [name, notation, language],
    false,
  )
}

export function useToggleWordBook(word: Word, source: WordSource) {
  const { id, language, languageCategory } = source

  return useCallback(async () => {
    const key = entryKey(language, word)
    try {
      // One transaction, so two quick presses add and then remove the word.
      await wordBookDB.transaction('rw', wordBookDB.words, async () => {
        if (await wordBookDB.words.get(key)) {
          await wordBookDB.words.delete(key)
          return
        }
        await wordBookDB.words.add(toEntry(word, { id, language, languageCategory }))
      })
    } catch (error) {
      console.error('更新生词本时出错：', error)
      alert(i18n.t('wordBook.saveFailed'))
    }
  }, [word, id, language, languageCategory])
}

export async function removeFromWordBook(entry: IWordBookEntry) {
  await wordBookDB.words.delete(entryKey(entry.language, entry))
}

/** Puts a removed word back at its old place in the list. */
export async function restoreToWordBook(entry: IWordBookEntry) {
  await wordBookDB.words.put(entry)
}

/** Adds the words that are not in the list yet, and returns them. The others stay as they are. */
export async function addMissingWords(table: Table<IWordBookEntry, [string, string, string]>, entries: IWordBookEntry[]) {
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
export async function removeAddedWords(table: Table<IWordBookEntry, [string, string, string]>, entries: IWordBookEntry[]) {
  await table.db.transaction('rw', table, async () => {
    const keys = entries.map((entry) => entryKey(entry.language, entry))
    const current = await table.bulkGet(keys)
    await table.bulkDelete(keys.filter((_, index) => current[index]?.addedAt === entries[index].addedAt))
  })
}
