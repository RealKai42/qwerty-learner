import type { IWordBookEntry } from './record'
import { entryKey, orFallback, removeEntries, toCurrentEntries, toEntry } from './word-book'
import type { Dictionary, LanguageType, Word } from '@/typings'
import { getCurrentSpelling, isOldName } from '@/utils/renamedWords'
import { safeStorage } from '@/utils/safeStorage'
import type { Table } from 'dexie'
import Dexie, { liveQuery } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState, useSyncExternalStore } from 'react'

/** The words that the user knows well, so that the chapters skip them. A database of its own, for the same reason as the word book. */
class KnownWordsDB extends Dexie {
  words!: Table<IWordBookEntry, [string, string, string]>

  constructor() {
    super('KnownWordsDB')
    this.version(1).stores({ words: '[language+name+notation],addedAt' })
  }
}

export const knownWordsDB = new KnownWordsDB()

/** Set once there may be known words. Without it a chapter starts at once, and does not wait for the database. */
const FLAG_KEY = 'hasKnownWords'
/** A chapter does not wait longer than this for the database, in milliseconds. */
const MAX_WAIT = 1500

function hasFlag() {
  return safeStorage.getItem(FLAG_KEY) !== null
}

function setFlag() {
  safeStorage.setItem(FLAG_KEY, 'true')
}

// All keys stay in memory, so that a chapter can be filtered without a query for each word.
let knownKeys: ReadonlySet<string> = new Set()
let isReady = !hasFlag()
const listeners = new Set<() => void>()

function update(keys: ReadonlySet<string>) {
  knownKeys = keys
  isReady = true
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The key of each known word. One that was saved with a misspelling also has the key of the corrected word. */
async function readKeys() {
  const keys: string[][] = await knownWordsDB.words.toCollection().primaryKeys()
  const oldKeys = keys.filter(([, name]) => isOldName(name)) as [string, string, string][]
  if (oldKeys.length === 0) return keys
  const entries = await knownWordsDB.words.bulkGet(oldKeys)
  return keys.concat(
    entries.flatMap((entry) => (entry ? [entryKey(entry.language, { ...entry, ...getCurrentSpelling(entry.dict, entry) })] : [])),
  )
}

// Also follows the changes in other tabs.
liveQuery(readKeys).subscribe({
  next: (keys) => {
    if (keys.length > 0) setFlag()
    update(new Set(keys.map((key) => JSON.stringify(key))))
  },
  error: (error) => {
    console.error('读取熟词时出错：', error)
    update(knownKeys)
  },
})

const keyOf = (word: Word, language: LanguageType) => JSON.stringify(entryKey(language, word))

/** Whether the word is known right now. Use `useIsKnownWord` for something that must follow a change. */
export function isKnownWord(word: Word, language: LanguageType): boolean {
  return knownKeys.has(keyOf(word, language))
}

export function useIsKnownWord(word: Word, language: LanguageType): boolean {
  return useSyncExternalStore(subscribe, () => isKnownWord(word, language))
}

/** Whether `isKnownWord` can be trusted. Only the first moments after opening the page have to wait. */
export function useAreKnownWordsReady(): boolean {
  const areReady = useSyncExternalStore(subscribe, () => isReady)
  const [isTimeOver, setIsTimeOver] = useState(false)
  useEffect(() => {
    if (areReady) return
    const timer = window.setTimeout(() => setIsTimeOver(true), MAX_WAIT)
    return () => window.clearTimeout(timer)
  }, [areReady])
  return areReady || isTimeOver
}

/** The known words, latest first. `undefined` while they load, `null` when they can't be read. */
export function useKnownWords(): IWordBookEntry[] | null | undefined {
  return useLiveQuery(
    () => orFallback(async () => toCurrentEntries(await knownWordsDB.words.orderBy('addedAt').reverse().toArray()), null),
    [],
  )
}

/** Throws when the browser blocks the storage. */
export async function addKnownWord(word: Word, source: Pick<Dictionary, 'id' | 'language' | 'languageCategory'>) {
  await restoreKnownWord([toEntry(word, source)])
}

export async function restoreKnownWord(entries: IWordBookEntry[]) {
  await knownWordsDB.words.bulkPut(entries)
  const keys = new Set(knownKeys)
  entries.concat(toCurrentEntries(entries)).forEach((entry) => keys.add(keyOf(entry, entry.language)))
  update(keys)
}

export async function removeKnownWord(word: Word, language: LanguageType) {
  const entries = await removeEntries(knownWordsDB.words, language, word)
  const keys = new Set(knownKeys)
  ;[word, ...entries].forEach((item) => keys.delete(keyOf(item, language)))
  update(keys)
  return entries
}
