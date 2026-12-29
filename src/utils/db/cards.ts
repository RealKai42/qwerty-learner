import { getUTCUnixTimestamp } from '..'
import { createId } from './createId'
import { noteRemaining } from '@/utils/backup-folder/removed'
import type { AskedAs } from '@/utils/memorize/plan'
import type { Table } from 'dexie'
import Dexie from 'dexie'

/**
 * One answer on a card. Records are only added, never changed, so that two devices or tabs cannot disagree about one. When a
 * word comes back is worked out from them and is not saved.
 */
export interface ICardRecord {
  /** Begins with the time, so that the ids are in order, and is different on every device. */
  id: string
  word: string
  dict: string
  // 单位为 s，和单词的记录一样
  timeStamp: number
  isRecalled: boolean
  /** Whether the user looked at the word and said whether they knew it, or typed it from memory. */
  askedAs: AskedAs
  /** From the moment that the card was there until the answer, in ms. Nothing uses it yet, but it can't be found out later. */
  duration?: number
  /** The user has taken back the answer with this id, and this record is no answer itself. */
  undoes?: string
}

/** Whether a value from a backup can be saved and read again. */
export function isCardRecord(value: unknown): value is ICardRecord {
  const record = value as Partial<ICardRecord> | null
  return (
    typeof record === 'object' &&
    record !== null &&
    [record.id, record.word, record.dict].every((part) => typeof part === 'string' && part !== '') &&
    typeof record.timeStamp === 'number' &&
    Number.isFinite(record.timeStamp) &&
    record.timeStamp >= 0 &&
    typeof record.isRecalled === 'boolean' &&
    (record.askedAs === 'look' || record.askedAs === 'spell') &&
    (record.duration === undefined || (typeof record.duration === 'number' && record.duration >= 0)) &&
    (record.undoes === undefined || typeof record.undoes === 'string')
  )
}

/** A database of its own, for the same reason as the word book: older versions could not open a newer RecordDB. */
class CardDB extends Dexie {
  records!: Table<ICardRecord, string>

  constructor() {
    super('CardDB')
    this.version(1).stores({ records: 'id' })
  }
}

export const cardDB = new CardDB()

const UNSAVED_KEY = 'unsavedCards'

/**
 * Records on their way to the database. A write can fail, or the page can close before it ends, so a copy stays in the
 * storage until then, and the next visit saves it.
 */
let unsaved: ICardRecord[] = readUnsaved()

function readUnsaved(): ICardRecord[] {
  try {
    const saved = JSON.parse(localStorage.getItem(UNSAVED_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter(isCardRecord) : []
  } catch {
    return []
  }
}

/** Changes only the given records, because another tab may have some of its own here. */
function updateUnsavedCopy({ added = [], removed = [] }: { added?: ICardRecord[]; removed?: ICardRecord[] }) {
  const ids = new Set([...added, ...removed].map(({ id }) => id))
  try {
    const records = [...readUnsaved().filter(({ id }) => !ids.has(id)), ...added]
    if (records.length > 0) localStorage.setItem(UNSAVED_KEY, JSON.stringify(records))
    else localStorage.removeItem(UNSAVED_KEY)
  } catch {
    // The storage is blocked or full. The records stay in memory until the page is closed.
  }
}

/** Saves the records that are not in the database yet. Throws when that fails, and keeps them for the next try. */
export async function saveUnsavedCards() {
  const records = unsaved
  if (records.length === 0) return
  // The same record a second time changes nothing.
  await cardDB.records.bulkPut(records)
  const ids = new Set(records.map(({ id }) => id))
  unsaved = unsaved.filter(({ id }) => !ids.has(id))
  updateUnsavedCopy({ removed: records })
}

type NewCard = Omit<ICardRecord, 'id' | 'timeStamp'>

/** `saving` fails when the browser does not save the record. It counts all the same, and is tried again with the next one. */
export function saveCard(record: NewCard): { id: string; saving: Promise<void> } {
  const saved = { ...record, id: createId(), timeStamp: getUTCUnixTimestamp() }
  unsaved = [...unsaved, saved]
  updateUnsavedCopy({ added: [saved] })
  return { id: saved.id, saving: saveUnsavedCards() }
}

/** How many records are read at once, so that the page does not stop for long-time users. */
const CHUNK_LENGTH = 2000

/** What was read before. Records are only added, so the next time only the new ones are read. */
let known: ICardRecord[] = []

async function readKnown(): Promise<ICardRecord[]> {
  // A record from a backup or of another tab can have an earlier id, and a merge can be taken back.
  const lastId = known[known.length - 1]?.id ?? ''
  if (known.length > 0 && (await cardDB.records.where(':id').belowOrEqual(lastId).count()) !== known.length) known = []
  const records = [...known]
  for (;;) {
    const chunk = await cardDB.records
      .where(':id')
      .above(records[records.length - 1]?.id ?? '')
      .limit(CHUNK_LENGTH)
      .toArray()
    records.push(...chunk)
    if (chunk.length < CHUNK_LENGTH) break
  }
  known = records
  return records
}

let pendingRead: Promise<unknown> = Promise.resolve()

/** After a merge, or when one is taken back. As many other records can have come instead, so their number does not tell. */
function forgetKnown() {
  // A read that is on its way would put back what it has read.
  pendingRead = pendingRead
    .catch(() => undefined)
    .then(() => {
      known = []
    })
}

/** All records, also those that could not be saved yet. Throws when the database can't be read. */
export async function readAllCards(): Promise<ICardRecord[]> {
  // One after the other, or a slower reader would put back what it has read.
  const read = pendingRead.catch(() => undefined).then(readKnown)
  pendingRead = read
  const records = await read
  if (unsaved.length === 0) return records
  const ids = new Set(records.map(({ id }) => id))
  return [...records, ...unsaved.filter(({ id }) => !ids.has(id))]
}

/** The records for the cards, which go on without a database. */
export async function readCards(): Promise<ICardRecord[]> {
  await saveUnsavedCards().catch((error) => console.error('保存记单词的记录时出错：', error))
  return readAllCards().catch((error) => {
    console.error('读取记单词的记录时出错：', error)
    return unsaved
  })
}

/** The records in a backup. An older backup has none. Throws when one of them is broken. */
export function parseCards(records: unknown): ICardRecord[] {
  if (records === undefined) return []
  if (!Array.isArray(records) || !records.every(isCardRecord)) throw new Error('The backup has a broken card')
  return records
}

/** The records that are not here yet. */
export async function findMissingCards(records: ICardRecord[]): Promise<ICardRecord[]> {
  const ids = new Set([...(await cardDB.records.toCollection().primaryKeys()), ...unsaved.map(({ id }) => id)])
  return Array.from(new Map(records.map((record) => [record.id, record])).values()).filter(({ id }) => !ids.has(id))
}

/** Adds the records that are not here yet, all or none, and returns their ids. The current ones are never changed. */
export async function addMissingCards(records: ICardRecord[]): Promise<string[]> {
  const ids = await cardDB.transaction('rw', cardDB.records, async () => {
    const missing = await findMissingCards(records)
    await cardDB.records.bulkAdd(missing)
    if (missing.length > 0) noteRemaining({ cards: await cardDB.records.count() })
    return missing.map(({ id }) => id)
  })
  forgetKnown()
  return ids
}

/** Takes the records away again. A second time changes nothing. */
export async function removeCards(ids: string[]) {
  const left = await cardDB.transaction('rw', cardDB.records, async () => {
    await cardDB.records.bulkDelete(ids)
    return cardDB.records.count()
  })
  forgetKnown()
  noteRemaining({ cards: left })
}
