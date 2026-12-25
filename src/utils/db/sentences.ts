import { getUTCUnixTimestamp } from '..'
import { createId } from './createId'
import type { LetterMistakes } from './record'
import type { Table } from 'dexie'
import Dexie from 'dexie'

/** How much of the sentence is in view: all of it, all but the words to remember, only the translation, or nothing. */
export type SentenceMode = 'copy' | 'cloze' | 'translation' | 'dictation'
const MODES: readonly unknown[] = ['copy', 'cloze', 'translation', 'dictation'] satisfies SentenceMode[]

export type SentenceMistake = {
  word: string
  count: number
  /** Whether the user looked at the word while it was hidden. */
  isPeeked?: boolean
}

/**
 * The keys of one word of a sentence, in the form of the word records, for the statistics of keys and fingers.
 * Records from before 2026-12 have none.
 */
export type WordKeys = {
  /** The characters that were typed, so without the punctuation that the user left out. */
  word: string
  /** The time before each character after the first one, in milliseconds. */
  timing: number[]
  /** The wrong keys, by the place of the right one in `word`. */
  mistakes?: LetterMistakes
  /** The word was not in view. A mistake there is not a slip of the finger, and a pause is time to remember. */
  isHidden?: true
}

/** One typed sentence. Records are only added, never changed, so that two devices or tabs cannot disagree about one. */
export interface ISentenceRecord {
  /** Begins with the time, so that the ids are in order, and is different on every device. */
  id: string
  /** The word that the sentence is an example of. The sentence itself can be rewritten later. */
  word: string
  dict: string
  mode: SentenceMode
  // 单位为 s，和单词的记录一样
  timeStamp: number
  // 单位为 ms，不包括停下来的时间
  time: number
  // 正确和错误的按键次数
  correctCount: number
  wrongCount: number
  mistakes: SentenceMistake[]
  /** One for each word that was typed. */
  keys?: WordKeys[]
  /** The user went on without typing it. */
  isSkipped?: boolean
}

const isCount = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0
const isMistake = (value: Partial<SentenceMistake> | null) => typeof value?.word === 'string' && isCount(value.count)
export const isMistakeList = (value: unknown): value is SentenceMistake[] => Array.isArray(value) && value.every(isMistake)
const isWordKeys = (value: Partial<WordKeys> | null) =>
  typeof value === 'object' &&
  value !== null &&
  typeof value.word === 'string' &&
  Array.isArray(value.timing) &&
  value.timing.every(isCount) &&
  (value.mistakes === undefined ||
    (typeof value.mistakes === 'object' &&
      value.mistakes !== null &&
      Object.values(value.mistakes).every((keys) => Array.isArray(keys) && keys.every((key) => typeof key === 'string'))))

/** The keys are an extra. Without them, or with broken ones from a file, the record itself is as good as before. */
export function withValidKeys<T extends { keys?: unknown }>(record: T): T {
  if (record.keys === undefined || (Array.isArray(record.keys) && record.keys.every(isWordKeys))) return record
  const rest = { ...record }
  delete rest.keys
  return rest
}

/** The copy in the storage is for the result. The keys would fill it much sooner. */
export function withoutKeys<T extends { keys?: unknown }>(record: T): T {
  const rest = { ...record }
  delete rest.keys
  return rest
}

export const isSentenceMode = (value: unknown): value is SentenceMode => MODES.includes(value)

/** Whether a value from a backup can be saved and read again. */
export function isSentenceRecord(value: unknown): value is ISentenceRecord {
  const record = value as Partial<ISentenceRecord> | null
  return (
    typeof record === 'object' &&
    record !== null &&
    [record.id, record.word, record.dict].every((part) => typeof part === 'string' && part !== '') &&
    isSentenceMode(record.mode) &&
    [record.timeStamp, record.time, record.correctCount, record.wrongCount].every(isCount) &&
    isMistakeList(record.mistakes)
  )
}

/** A database of its own, for the same reason as the word book: older versions could not open a newer RecordDB. */
class SentenceDB extends Dexie {
  records!: Table<ISentenceRecord, string>

  constructor() {
    super('SentenceDB')
    this.version(1).stores({ records: 'id,timeStamp' })
  }
}

export const sentenceDB = new SentenceDB()

const UNSAVED_KEY = 'unsavedSentences'

/**
 * Records on their way to the database. A write can fail, or the page can close before it ends, so a copy stays in the
 * storage until then, and the next visit saves it.
 */
let unsaved: ISentenceRecord[] = readUnsaved()

function readUnsaved(): ISentenceRecord[] {
  try {
    const saved = JSON.parse(localStorage.getItem(UNSAVED_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter(isSentenceRecord).map(withValidKeys) : []
  } catch {
    return []
  }
}

/** Changes only the given records, because another tab may have some of its own here. */
function updateUnsavedCopy({ added = [], removed = [] }: { added?: ISentenceRecord[]; removed?: ISentenceRecord[] }) {
  const ids = new Set([...added, ...removed].map(({ id }) => id))
  try {
    const records = [...readUnsaved().filter(({ id }) => !ids.has(id)), ...added.map(withoutKeys)]
    if (records.length > 0) localStorage.setItem(UNSAVED_KEY, JSON.stringify(records))
    else localStorage.removeItem(UNSAVED_KEY)
  } catch {
    // The storage is blocked or full. The records stay in memory until the page is closed.
  }
}

/** Saves the records that are not in the database yet. Throws when that fails, and keeps them for the next try. */
export async function saveUnsavedSentences() {
  const records = unsaved
  if (records.length === 0) return
  // The same record a second time changes nothing.
  await sentenceDB.records.bulkPut(records)
  const ids = new Set(records.map(({ id }) => id))
  unsaved = unsaved.filter(({ id }) => !ids.has(id))
  updateUnsavedCopy({ removed: records })
}

/** Throws when the browser does not save the record. It is tried again with the next one. */
export async function saveSentence(record: Omit<ISentenceRecord, 'id' | 'timeStamp'>) {
  const saved = { ...record, id: createId(), timeStamp: getUTCUnixTimestamp() }
  unsaved = [...unsaved, saved]
  updateUnsavedCopy({ added: [saved] })
  await saveUnsavedSentences()
}

/** How many records are read at once, so that the page does not stop for long-time users. */
const CHUNK_LENGTH = 2000

/** All records, also those that could not be saved yet. Throws when the database can't be read. */
export async function readAllSentences(): Promise<ISentenceRecord[]> {
  const records: ISentenceRecord[] = []
  for (let lastId = ''; ; ) {
    const chunk = await sentenceDB.records.where(':id').above(lastId).limit(CHUNK_LENGTH).toArray()
    records.push(...chunk)
    if (chunk.length < CHUNK_LENGTH) break
    lastId = chunk[chunk.length - 1].id
  }
  const ids = new Set(records.map(({ id }) => id))
  return [...records, ...unsaved.filter(({ id }) => !ids.has(id))]
}

/** The records for the practice, which goes on without a database. */
export async function readSentences(): Promise<ISentenceRecord[]> {
  await saveUnsavedSentences().catch((error) => console.error('保存句子记录时出错：', error))
  return readAllSentences().catch((error) => {
    console.error('读取句子记录时出错：', error)
    return unsaved
  })
}

/** The records in a backup. An older backup has none. Throws when one of them is broken. */
export function parseSentences(records: unknown): ISentenceRecord[] {
  if (records === undefined) return []
  if (!Array.isArray(records) || !records.every(isSentenceRecord)) throw new Error('The backup has a broken sentence')
  return records.map(withValidKeys)
}

/** The records that are not here yet. */
export async function findMissingSentences(records: ISentenceRecord[]): Promise<ISentenceRecord[]> {
  const ids = new Set([...(await sentenceDB.records.toCollection().primaryKeys()), ...unsaved.map(({ id }) => id)])
  return Array.from(new Map(records.map((record) => [record.id, record])).values()).filter(({ id }) => !ids.has(id))
}

/** Adds the records that are not here yet, all or none, and returns their ids. The current ones are never changed. */
export async function addMissingSentences(records: ISentenceRecord[]): Promise<string[]> {
  return sentenceDB.transaction('rw', sentenceDB.records, async () => {
    const missing = await findMissingSentences(records)
    await sentenceDB.records.bulkAdd(missing)
    return missing.map(({ id }) => id)
  })
}

/** Takes the records away again. A second time changes nothing. */
export async function removeSentences(ids: string[]) {
  await sentenceDB.records.bulkDelete(ids)
}
