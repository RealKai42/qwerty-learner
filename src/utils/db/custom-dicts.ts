import { createId } from './createId'
import type { CustomDictBackup, CustomDictPreview, ICustomDict, ICustomWord } from './custom-dict-db'
import { CUSTOM_ID_PREFIX, customDictDB, mergeCustomDicts } from './custom-dict-db'
import { CHAPTER_LENGTH } from '@/constants'
import type { CustomDictEntry } from '@/resources/customDictionaryIndex'
import { CUSTOM_URL, INDEX_KEY, readIndex, register } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import type { Word } from '@/typings'
import { safeStorage } from '@/utils/safeStorage'
import { mutate } from 'swr'

const byPlace = (a: ICustomWord, b: ICustomWord) => a.chapter - b.chapter || a.order - b.order || (a.id < b.id ? -1 : 1)

const wordsOf = (dictId: string) => customDictDB.words.where('dict').equals(dictId)

async function toEntry(dict: ICustomDict): Promise<CustomDictEntry> {
  const chapterLengths: number[] = []
  await wordsOf(dict.id).each((word) => {
    if (word.deleted) return
    while (chapterLengths.length <= word.chapter) chapterLengths.push(0)
    chapterLengths[word.chapter] += 1
  })
  const { id, name, description, language, languageCategory, chapterNames, deletedAt } = dict
  return { id, name, description, language, languageCategory, chapterNames, deletedAt, chapterLengths }
}

const listeners = new Set<() => void>()
let version = 0

/** For `useSyncExternalStore`: the pages that list the dictionaries of the user. */
export const subscribeToCustomDicts = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const getCustomDictsVersion = () => version

/** The copy that the pages read, and the words that a page may already have loaded. */
function writeIndex(entries: CustomDictEntry[], changedIds: string[]) {
  safeStorage.setItem(INDEX_KEY, JSON.stringify(entries))
  register(idDictionaryMap, entries)
  changedIds.forEach((id) => void mutate(CUSTOM_URL + id))
  version += 1
  listeners.forEach((listener) => listener())
}

/**
 * Writes the copy that the pages read from what the database has: all of it when the site opens and after a merge,
 * or only the given dictionaries after a change to them.
 */
export async function refreshIndex(dictIds?: string[]): Promise<void> {
  if (!dictIds) {
    const dicts = await customDictDB.dicts.toArray()
    // Most users have none, and nothing needs to be written for them.
    if (dicts.length === 0 && readIndex().length === 0) return
    writeIndex(
      await Promise.all(dicts.map(toEntry)),
      dicts.map((dict) => dict.id),
    )
    return
  }
  const dicts = (await customDictDB.dicts.bulkGet(dictIds)).filter((dict): dict is ICustomDict => !!dict)
  const fresh = await Promise.all(dicts.map(toEntry))
  const kept = readIndex().filter((entry) => !dictIds.includes(entry.id))
  writeIndex([...kept, ...fresh], dictIds)
}

/** The words as a chapter shows them. */
export async function readCustomWords(dictId: string): Promise<Word[]> {
  const rows = (await wordsOf(dictId).toArray()).filter((word) => !word.deleted).sort(byPlace)
  return rows.map(({ name, trans, usphone, ukphone, notation }) => ({ name, trans, usphone, ukphone, ...(notation ? { notation } : {}) }))
}

/** The rows of a dictionary in the order of its chapters, for the page where the user edits them. */
export async function readCustomRows(dictId: string): Promise<ICustomWord[]> {
  return (await wordsOf(dictId).toArray()).filter((word) => !word.deleted).sort(byPlace)
}

export type NewWord = Pick<Word, 'name' | 'trans' | 'usphone' | 'ukphone'> & { chapter?: number }
export type NewDict = Pick<ICustomDict, 'name' | 'description' | 'language' | 'languageCategory' | 'chapterNames'>

export async function createCustomDict(info: NewDict, words: NewWord[], now = Date.now()): Promise<string> {
  // The random part of the id: two computers must never make the same one.
  const id = CUSTOM_ID_PREFIX + createId().split('-')[1].slice(0, 12)
  const rows: ICustomWord[] = words.map((word, index) => ({
    id: `${id}:${index.toString(36)}`,
    dict: id,
    name: word.name,
    trans: word.trans,
    usphone: word.usphone,
    ukphone: word.ukphone,
    chapter: word.chapter ?? Math.floor(index / CHAPTER_LENGTH),
    order: index,
    updatedAt: now,
  }))
  await customDictDB.transaction('rw', customDictDB.dicts, customDictDB.words, async () => {
    await customDictDB.dicts.add({ ...info, id, createdAt: now, updatedAt: now })
    await customDictDB.words.bulkAdd(rows)
  })
  await refreshIndex([id])
  return id
}

export async function updateCustomDict(
  id: string,
  change: Partial<Pick<ICustomDict, 'name' | 'description' | 'chapterNames'>>,
  now = Date.now(),
) {
  await customDictDB.dicts.update(id, { ...change, updatedAt: now })
  await refreshIndex([id])
}

/** The dictionary is not offered any more. Its words stay, so that the mistakes and statistics from it keep their meanings. */
export async function deleteCustomDict(id: string, now = Date.now()) {
  await customDictDB.dicts.update(id, { deletedAt: now, updatedAt: now })
  await refreshIndex([id])
}

export async function restoreCustomDict(id: string, now = Date.now()) {
  await customDictDB.dicts
    .where('id')
    .equals(id)
    .modify((dict) => {
      delete dict.deletedAt
      dict.updatedAt = now
    })
  await refreshIndex([id])
}

export async function updateCustomWord(
  id: string,
  change: Partial<Pick<ICustomWord, 'name' | 'trans' | 'usphone' | 'ukphone'>>,
  now = Date.now(),
) {
  const word = await customDictDB.words.get(id)
  if (!word) return
  await customDictDB.words.update(id, { ...change, updatedAt: now })
  // The chapters keep their lengths, so the copy for the pages stays as it is.
  void mutate(CUSTOM_URL + word.dict)
}

/** The row stays with a mark, so that a backup from before does not bring the word back. */
export async function deleteCustomWord(id: string, now = Date.now()) {
  const word = await customDictDB.words.get(id)
  if (!word || word.deleted) return
  await customDictDB.words.update(id, { deleted: true, updatedAt: now })
  await refreshIndex([word.dict])
}

/** At the end of the last chapter, or in a new one when that is full. */
export async function addCustomWord(dictId: string, word: NewWord, now = Date.now()): Promise<string> {
  const rows = await wordsOf(dictId).toArray()
  const lastChapter = rows.reduce((max, row) => Math.max(max, row.chapter), 0)
  const inLast = rows.filter((row) => row.chapter === lastChapter && !row.deleted).length
  const chapter = word.chapter ?? (inLast >= CHAPTER_LENGTH ? lastChapter + 1 : lastChapter)
  const order = rows.reduce((max, row) => Math.max(max, row.order), -1) + 1
  // The time and a random part: two computers that both add a word must not give it the same id.
  const id = `${dictId}:${now.toString(36)}${createId().split('-')[1].slice(0, 6)}`
  const { name, trans, usphone, ukphone } = word
  await customDictDB.words.add({ id, dict: dictId, name, trans, usphone, ukphone, chapter, order, updatedAt: now })
  await refreshIndex([dictId])
  return id
}

/** Merges the dictionaries of a backup, and lets the pages know them. */
export async function mergeCustomDictBackup(backup: CustomDictBackup): Promise<{ preview: CustomDictPreview; undo?: () => Promise<void> }> {
  const { preview, undo } = await mergeCustomDicts(backup)
  if (!undo) return { preview }
  await refreshIndex()
  return {
    preview,
    undo: async () => {
      await undo()
      await refreshIndex()
    },
  }
}
