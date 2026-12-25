import type { LanguageCategoryType, LanguageType } from '@/typings'
import { safeStorage } from '@/utils/safeStorage'
import type { Table } from 'dexie'
import Dexie from 'dexie'

/** Every id of a dictionary of the user starts with this, so that it can never be the id of one of the site. */
export const CUSTOM_ID_PREFIX = 'my-'
export const isCustomDictId = (id: unknown): id is string => typeof id === 'string' && /^my-[a-z0-9]{6,20}$/.test(id)

export interface ICustomDict {
  id: string
  name: string
  description: string
  language: LanguageType
  languageCategory: LanguageCategoryType
  chapterNames?: Record<number, string>
  // 单位为 ms
  createdAt: number
  /** Of the name and so on, and of deleting or restoring. The words have their own. */
  updatedAt: number
  deletedAt?: number
}

export interface ICustomWord {
  id: string
  dict: string
  name: string
  trans: string[]
  usphone: string
  ukphone: string
  notation?: string
  /** Stays the same when other words come or go, so that the records of a chapter stay with its words. */
  chapter: number
  /** The place in the chapter. Not always a whole number: a word put between two others gets a number in between. */
  order: number
  // 单位为 ms
  updatedAt: number
  /** The row stays, so that a backup from before does not bring the word back. */
  deleted?: boolean
  /**
   * In milliseconds, when the spelling was changed last. It counts by itself in a merge: another computer that has
   * only corrected the meaning, but later, must not bring the old spelling back.
   */
  nameAt?: number
  /**
   * In milliseconds, when the user has put another word in the place of the one before. The row of the new word wins
   * as a whole in a merge, or it would get the meaning of the old one.
   */
  replacedAt?: number
  /** Former spellings, for the records that were typed with them. */
  oldNames?: string[]
}

/** A database of its own, for the same reason as the word book: older versions could not open a newer RecordDB. */
class CustomDictDB extends Dexie {
  dicts!: Table<ICustomDict, string>
  words!: Table<ICustomWord, string>
  changes!: Table<{ id: 'last'; note: string }, string>

  constructor() {
    super('CustomDictDB')
    this.version(1).stores({ dicts: 'id', words: 'id,dict', changes: 'id' })
  }
}

export const customDictDB = new CustomDictDB()

export type CustomDictBackup = { dicts: ICustomDict[]; words: ICustomWord[] }

/** Two spellings with the same key are the same word in a dictionary. */
export const toNameKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ')

const listeners = new Set<() => void>()
let version = 0

/** For `useSyncExternalStore`: told after every change in this tab. */
export const subscribeToCustomDicts = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const getCustomDictsVersion = () => version
export function notifyCustomDicts() {
  version += 1
  listeners.forEach((listener) => listener())
}

/**
 * Changes the dictionaries, and notes in the same transaction that they have changed. A corrected meaning changes no
 * count, so the saving outside of the browser looks at the note to know whether its file has what the browser has.
 * Nobody can read the new note with the old words, or the other way round.
 */
export function changeCustomDicts<T>(change: () => Promise<T>): Promise<T> {
  const { dicts, words, changes } = customDictDB
  return customDictDB.transaction('rw', dicts, words, changes, async () => {
    const result = await change()
    await changes.put({ id: 'last', note: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}` })
    return result
  })
}

/** The copy of the list that the pages read. With it, there are dictionaries, also when their database can't be opened. */
export const INDEX_KEY = 'customDictIndex'

const mayHaveDicts = () => ![null, '[]'].includes(safeStorage.getItem(INDEX_KEY))

/**
 * Without the database, someone who never made a dictionary has none. For anyone else it is an error: a backup must
 * not lack the dictionaries without a word about it.
 */
const orNone = <T>(read: Promise<T>, none: T): Promise<T> =>
  read.catch((error) => {
    if (mayHaveDicts()) throw error
    return none
  })

/** How many rows each dictionary has, with the removed words, and the note of the last change. */
export const describeCustomDicts = () => orNone(readDescription(), { note: '', rows: {} })

function readDescription(): Promise<{ note: string; rows: Record<string, number> }> {
  const { dicts, words, changes } = customDictDB
  return customDictDB.transaction('r', dicts, words, changes, async () => {
    const ids = await dicts.toCollection().primaryKeys()
    const counts = await Promise.all(ids.map((id) => words.where('dict').equals(id).count()))
    return { note: (await changes.get('last'))?.note ?? '', rows: Object.fromEntries(ids.map((id, index) => [id, counts[index]])) }
  })
}

/** Above 0 when the other computer was the last one to put another word there. */
const compareReplaced = (own: ICustomWord, other: ICustomWord) => (other.replacedAt ?? 0) - (own.replacedAt ?? 0)

const isNewerIn = (own: ICustomWord, other: ICustomWord) => {
  const replaced = compareReplaced(own, other)
  return replaced > 0 || (replaced === 0 && (other.updatedAt > own.updatedAt || (other.nameAt ?? 0) > (own.nameAt ?? 0)))
}

/** One word from two computers: the row that was changed last, with the spelling that was changed last. */
function uniteWord(own: ICustomWord, other: ICustomWord): ICustomWord {
  const replaced = compareReplaced(own, other)
  if (replaced !== 0) return replaced > 0 ? other : own
  const row = other.updatedAt > own.updatedAt ? other : own
  const nameAt = Math.max(own.nameAt ?? 0, other.nameAt ?? 0)
  if ((row.nameAt ?? 0) === nameAt) return row
  const { name, usphone, ukphone, oldNames } = row === own ? other : own
  return { ...row, name, usphone, ukphone, oldNames, nameAt }
}

/** The dictionaries of several backups as one: of a row that is in more than one, the version that was changed last. */
export function uniteCustomDicts(backups: CustomDictBackup[]): CustomDictBackup {
  const latest = <T extends { id: string; updatedAt: number }>(rows: T[]): T[] => {
    const byId = new Map<string, T>()
    rows.forEach((row) => {
      const other = byId.get(row.id)
      if (!other || row.updatedAt > other.updatedAt) byId.set(row.id, row)
    })
    return Array.from(byId.values())
  }
  const words = new Map<string, ICustomWord>()
  backups
    .flatMap(({ words }) => words)
    .forEach((word) => {
      const other = words.get(word.id)
      words.set(word.id, other ? uniteWord(other, word) : word)
    })
  return { dicts: latest(backups.flatMap(({ dicts }) => dicts)), words: Array.from(words.values()) }
}

export const readCustomDictBackup = (): Promise<CustomDictBackup> =>
  orNone(
    // At one moment, so that no word is without its dictionary.
    customDictDB.transaction('r', customDictDB.dicts, customDictDB.words, async () => {
      const [dicts, words] = await Promise.all([customDictDB.dicts.toArray(), customDictDB.words.toArray()])
      return { dicts, words }
    }),
    { dicts: [], words: [] },
  )

const isText = (value: unknown): value is string => typeof value === 'string'
const isTime = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0

/** The dictionaries of a backup. Throws when one is broken, before anything is changed. A backup from before has none. */
export function parseCustomDicts(value: unknown): CustomDictBackup {
  if (value === undefined || value === null) return { dicts: [], words: [] }
  const { dicts, words: allWords } = value as Partial<CustomDictBackup>
  if (!Array.isArray(dicts) || !Array.isArray(allWords)) throw new Error('The backup has broken dictionaries')
  const isDict = (dict: ICustomDict) =>
    isCustomDictId(dict?.id) && isText(dict.name) && isText(dict.language) && isText(dict.languageCategory) && isTime(dict.updatedAt)
  const ids = new Set(dicts.map((dict) => dict?.id))
  // A word whose dictionary is not there can't be shown anywhere. It must not keep the records from being restored.
  const words = allWords.filter((word) => !isCustomDictId(word?.dict) || ids.has(word.dict))
  const isWord = (word: ICustomWord) =>
    isText(word?.id) &&
    ids.has(word.dict) &&
    word.id.startsWith(`${word.dict}:`) &&
    isText(word.name) &&
    word.name.length > 0 &&
    Array.isArray(word.trans) &&
    word.trans.every(isText) &&
    Number.isInteger(word.chapter) &&
    word.chapter >= 0 &&
    word.chapter < 100_000 &&
    typeof word.order === 'number' &&
    Number.isFinite(word.order) &&
    isTime(word.updatedAt)
  if (!dicts.every(isDict) || !words.every(isWord)) throw new Error('The backup has a broken dictionary')
  if (ids.size !== dicts.length || new Set(words.map((word) => word.id)).size !== words.length) {
    throw new Error('The backup has a dictionary twice')
  }
  return {
    dicts: dicts.map((dict) => ({
      ...dict,
      description: isText(dict.description) ? dict.description : '',
      createdAt: isTime(dict.createdAt) ? dict.createdAt : dict.updatedAt,
    })),
    words: words.map((word) => ({
      ...word,
      nameAt: isTime(word.nameAt) ? word.nameAt : undefined,
      replacedAt: isTime(word.replacedAt) ? word.replacedAt : undefined,
      oldNames: Array.isArray(word.oldNames) ? word.oldNames.filter(isText) : undefined,
      usphone: isText(word.usphone) ? word.usphone : '',
      ukphone: isText(word.ukphone) ? word.ukphone : '',
    })),
  }
}

type Plan = {
  newDicts: ICustomDict[]
  changedDicts: ICustomDict[]
  newWords: ICustomWord[]
  changedWords: ICustomWord[]
}

/** A row of the backup wins only when it was changed later than the one here. With the same time, the one here stays. */
async function plan(backup: CustomDictBackup): Promise<Plan> {
  const [dicts, words] = await Promise.all([
    customDictDB.dicts.bulkGet(backup.dicts.map((dict) => dict.id)),
    customDictDB.words.bulkGet(backup.words.map((word) => word.id)),
  ])
  return {
    newDicts: backup.dicts.filter((_, index) => !dicts[index]),
    changedDicts: backup.dicts.filter((dict, index) => dicts[index] && dict.updatedAt > (dicts[index] as ICustomDict).updatedAt),
    newWords: backup.words.filter((_, index) => !words[index]),
    changedWords: backup.words.flatMap((word, index) => {
      const own = words[index]
      return own && isNewerIn(own, word) ? [uniteWord(own, word)] : []
    }),
  }
}

export type CustomDictPreview = { newDicts: number; changedDicts: number; newWords: number; changedWords: number }

export async function previewCustomDicts(backup: CustomDictBackup): Promise<CustomDictPreview> {
  const { newDicts, changedDicts, newWords, changedWords } = await plan(backup)
  const isSeen = (word: ICustomWord) => !word.deleted
  const ofOldDicts = (word: ICustomWord) => !newDicts.some((dict) => dict.id === word.dict)
  return {
    newDicts: newDicts.filter((dict) => !dict.deletedAt).length,
    changedDicts: changedDicts.length,
    newWords: newWords.filter(isSeen).filter(ofOldDicts).length,
    changedWords: changedWords.length,
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Also the rows that the preview does not tell of, such as a removed word that this browser has never had. */
const hasRowsToMerge = async (backup: CustomDictBackup) => Object.values(await plan(backup)).some((rows) => rows.length > 0)

/** Adds what the backup has more, and takes its version of what was changed later there. Returns how to take that back. */
export async function mergeCustomDicts(backup: CustomDictBackup): Promise<{ preview: CustomDictPreview; undo?: () => Promise<void> }> {
  const preview = await previewCustomDicts(backup)
  const { dicts: dictTable, words: wordTable } = customDictDB
  if (!(await hasRowsToMerge(backup))) return { preview }
  const done = await changeCustomDicts(async () => {
    // Planned again inside the transaction: another tab may have changed a word since the preview.
    const { newDicts, changedDicts, newWords, changedWords } = await plan(backup)
    const oldDicts = (await dictTable.bulkGet(changedDicts.map((dict) => dict.id))) as ICustomDict[]
    const oldWords = (await wordTable.bulkGet(changedWords.map((word) => word.id))) as ICustomWord[]
    await dictTable.bulkPut([...newDicts, ...changedDicts])
    await wordTable.bulkPut([...newWords, ...changedWords])
    await removeTwins()
    return { newDicts, changedDicts, newWords, changedWords, oldDicts, oldWords }

    /**
     * Both computers may have added the same word. The one that was changed last stays. Both choose the same one, so
     * that they still hold the same after merging each other.
     */
    async function removeTwins() {
      const dictIds = Array.from(new Set([...newWords, ...changedWords].map((word) => word.dict)))
      const rows = (await wordTable.where('dict').anyOf(dictIds).toArray()).filter((word) => !word.deleted)
      rows.sort((a, b) => b.updatedAt - a.updatedAt || (a.id < b.id ? -1 : 1))
      const seen = new Set<string>()
      for (const row of rows) {
        const key = `${row.dict}/${toNameKey(row.name)}`
        if (!seen.has(key)) {
          seen.add(key)
          continue
        }
        const removed = { ...row, deleted: true, updatedAt: row.updatedAt + 1 }
        await wordTable.put(removed)
        // So that taking the merge back knows it.
        const list = [newWords, changedWords].find((list) => list.some(({ id }) => id === row.id))
        if (list) list[list.findIndex(({ id }) => id === row.id)] = removed
        else {
          changedWords.push(removed)
          oldWords.push(row)
        }
      }
    }
  })
  if ([done.newDicts, done.changedDicts, done.newWords, done.changedWords].every((rows) => rows.length === 0)) return { preview }

  const undo = async () => {
    await changeCustomDicts(async () => {
      // Only what is still as the merge left it. A word that the user has changed since stays.
      const put = async <T extends { id: string }>(table: Table<T, string>, written: T[], old?: T[]) => {
        const now = await table.bulkGet(written.map((row) => row.id))
        const untouched = written.map((row, index) => (same(now[index], row) ? index : -1)).filter((index) => index >= 0)
        if (old) await table.bulkPut(untouched.map((index) => old[index]))
        else await table.bulkDelete(untouched.map((index) => written[index].id))
      }
      await put(wordTable, done.changedWords, done.oldWords)
      await put(wordTable, done.newWords)
      await put(dictTable, done.changedDicts, done.oldDicts)
      // A new dictionary goes only when none of its words stayed.
      const left = new Set(
        (
          await wordTable
            .where('dict')
            .anyOf(done.newDicts.map((dict) => dict.id))
            .toArray()
        ).map((word) => word.dict),
      )
      await put(
        dictTable,
        done.newDicts.filter((dict) => !left.has(dict.id)),
      )
    })
  }
  return { preview, undo }
}
