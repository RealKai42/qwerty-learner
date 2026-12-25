import { createId } from './createId'
import type { CustomDictBackup, CustomDictPreview, ICustomDict, ICustomWord } from './custom-dict-db'
import {
  CUSTOM_ID_PREFIX,
  changeCustomDicts,
  customDictDB,
  describeCustomDicts,
  mergeCustomDicts,
  notifyCustomDicts,
} from './custom-dict-db'
import { CHAPTER_LENGTH } from '@/constants'
import type { CustomDictEntry } from '@/resources/customDictionaryIndex'
import { CUSTOM_URL, INDEX_KEY, readIndex, register } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import type { Word } from '@/typings'
import { noteRemainingDicts } from '@/utils/backup-folder/removed'
import { safeStorage } from '@/utils/safeStorage'
import { mutate } from 'swr'

export { getCustomDictsVersion, subscribeToCustomDicts } from './custom-dict-db'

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

/** The copy that the pages read, and the words that a page may already have loaded. */
function writeIndex(entries: CustomDictEntry[], changedIds: string[]) {
  safeStorage.setItem(INDEX_KEY, JSON.stringify(entries))
  register(idDictionaryMap, entries)
  changedIds.forEach((id) => void mutate(CUSTOM_URL + id))
  notifyCustomDicts()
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
/**
 * The time of a change, always after the one before. The later change wins in a merge, and a clock that was set back
 * must not make a correction lose against the very words that it corrects.
 */
const timeAfter = (row: { updatedAt: number }, now: number) => Math.max(now, row.updatedAt + 1)

/** Changes the information of a dictionary. */
async function changeDict(id: string, change: (dict: ICustomDict, time: number) => ICustomDict, now: number) {
  await changeCustomDicts(async () => {
    const dict = await customDictDB.dicts.get(id)
    if (!dict) return
    const time = timeAfter(dict, now)
    await customDictDB.dicts.put({ ...change(dict, time), updatedAt: time })
  })
  await refreshIndex([id])
}

/** Changes a word that is still there. Returns its dictionary. */
const changeWord = (id: string, change: Partial<ICustomWord>, now: number) =>
  changeCustomDicts(async () => {
    const word = await customDictDB.words.get(id)
    if (!word || word.deleted) return undefined
    await customDictDB.words.put({ ...word, ...change, updatedAt: timeAfter(word, now) })
    return word.dict
  })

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
  await changeCustomDicts(async () => {
    await customDictDB.dicts.add({ ...info, id, createdAt: now, updatedAt: now })
    await customDictDB.words.bulkAdd(rows)
  })
  await refreshIndex([id])
  return id
}

export const updateCustomDict = (
  id: string,
  change: Partial<Pick<ICustomDict, 'name' | 'description' | 'chapterNames'>>,
  now = Date.now(),
) => changeDict(id, (dict) => ({ ...dict, ...change }), now)

/** The dictionary is not offered any more. Its words stay, so that the mistakes and statistics from it keep their meanings. */
export const deleteCustomDict = (id: string, now = Date.now()) => changeDict(id, (dict, time) => ({ ...dict, deletedAt: time }), now)

export const restoreCustomDict = (id: string, now = Date.now()) => changeDict(id, (dict) => ({ ...dict, deletedAt: undefined }), now)

export async function updateCustomWord(
  id: string,
  change: Partial<Pick<ICustomWord, 'name' | 'trans' | 'usphone' | 'ukphone'>>,
  now = Date.now(),
) {
  const dictId = await changeWord(id, change, now)
  if (!dictId) return
  // The chapters keep their lengths, so the copy for the pages stays as it is.
  void mutate(CUSTOM_URL + dictId)
  notifyCustomDicts()
}

/** The row stays with a mark, so that a backup from before does not bring the word back. */
export async function deleteCustomWord(id: string, now = Date.now()) {
  const dictId = await changeWord(id, { deleted: true }, now)
  if (dictId) await refreshIndex([dictId])
}

/** At the end of the last chapter, or in a new one when that is full. */
export async function addCustomWord(dictId: string, word: NewWord, now = Date.now()): Promise<string> {
  // The time and a random part: two computers that both add a word must not give it the same id.
  const id = `${dictId}:${now.toString(36)}${createId().split('-')[1].slice(0, 6)}`
  // The place is looked up in the same transaction: another tab may be adding a word as well.
  await changeCustomDicts(async () => {
    const rows = await wordsOf(dictId).toArray()
    const lastChapter = rows.reduce((max, row) => Math.max(max, row.chapter), 0)
    const inLast = rows.filter((row) => row.chapter === lastChapter && !row.deleted).length
    const chapter = word.chapter ?? (inLast >= CHAPTER_LENGTH ? lastChapter + 1 : lastChapter)
    const order = rows.reduce((max, row) => Math.max(max, row.order), -1) + 1
    const { name, trans, usphone, ukphone } = word
    await customDictDB.words.add({ id, dict: dictId, name, trans, usphone, ukphone, chapter, order, updatedAt: now })
  })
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
      // The only place where rows go away. The file in the folder may have more now.
      const { rows } = await describeCustomDicts()
      noteRemainingDicts(Object.fromEntries(backup.dicts.map(({ id }) => [id, rows[id] ?? 0])))
      await refreshIndex()
    },
  }
}
