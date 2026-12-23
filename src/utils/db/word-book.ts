import { db } from '.'
import type { IWordBookEntry } from './record'
import type { Dictionary, LanguageType, Word } from '@/typings'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback } from 'react'

// The same word from two dictionaries is one entry. Romaji spells homophones
// alike, so the notation is part of the key: "hana" is both 花 and 鼻.
function entryKey(language: LanguageType, word: Word): [LanguageType, string, string] {
  return [language, word.name, word.notation ?? '']
}

/** The saved words, latest first. `undefined` while they load. */
export function useWordBook(): IWordBookEntry[] | undefined {
  return useLiveQuery(() => db.wordBook.orderBy('addedAt').reverse().toArray(), [])
}

export function useIsInWordBook(word: Word, language: LanguageType): boolean {
  const { name, notation } = word
  return useLiveQuery(async () => Boolean(await db.wordBook.get(entryKey(language, word))), [name, notation, language], false)
}

export function useToggleWordBook(word: Word, source: Pick<Dictionary, 'id' | 'language' | 'languageCategory'>) {
  const { id, language, languageCategory } = source

  return useCallback(async () => {
    const key = entryKey(language, word)
    try {
      // One transaction, so two quick presses add and then remove the word.
      await db.transaction('rw', db.wordBook, async () => {
        if (await db.wordBook.get(key)) {
          await db.wordBook.delete(key)
          return
        }
        await db.wordBook.add({
          name: word.name,
          notation: word.notation ?? '',
          trans: word.trans,
          usphone: word.usphone ?? '',
          ukphone: word.ukphone ?? '',
          language,
          languageCategory,
          dict: id,
          addedAt: Date.now(),
        })
      })
    } catch (error) {
      console.error('更新生词本时出错：', error)
    }
  }, [word, id, language, languageCategory])
}

export async function removeFromWordBook(entry: IWordBookEntry) {
  await db.wordBook.delete(entryKey(entry.language, entry))
}
