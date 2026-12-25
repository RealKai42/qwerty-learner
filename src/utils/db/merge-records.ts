import { db } from '.'
import type { IChapterRecord, IReviewRecord, IWordRecord } from './record'
import { getWordContent } from './record'
import { countUpTo, noteRemaining, readSavedEnds } from '@/utils/backup-folder/removed'
import type { Table } from 'dexie'

/** How many records are read or written at once. */
const CHUNK_LENGTH = 2000

type Row = Record<string, unknown>
type RecordRow = IWordRecord | IChapterRecord | IReviewRecord

export type BackupRecords = { wordRecords: Row[]; chapterRecords: Row[]; reviewRecords: Row[] }
type TableName = keyof BackupRecords

const TABLE_NAMES = ['wordRecords', 'chapterRecords', 'reviewRecords'] as const

/**
 * What makes two records the same, apart from the words, which have `getWordContent`. The id is only a number within one
 * browser.
 */
const KEYS: Record<Exclude<TableName, 'wordRecords'>, string[]> = {
  chapterRecords: ['dict', 'chapter', 'timeStamp', 'time', 'correctCount', 'wrongCount', 'wordCount', 'correctWordIndexes', 'wordNumber'],
  reviewRecords: ['dict', 'createTime'],
}

const getKey = (name: TableName, row: Row) =>
  name === 'wordRecords' ? getWordContent(row) : JSON.stringify(KEYS[name].map((field) => row[field]))

/**
 * Gives the time of each record, for records in the order of their ids. A time in the future comes from a wrong clock,
 * and then the record before it tells more. The saved time stays as it is.
 */
function createClock(name: TableName) {
  // A small correction of the clock is fine.
  const latest = Date.now() / 1000 + 86_400
  let last = 0
  return (row: Row): number => {
    const time = row[name === 'reviewRecords' ? 'createTime' : 'timeStamp']
    if (typeof time === 'number' && time <= latest) last = time
    return last
  }
}

type CurrentRows = { ids: number[]; times: number[]; idsByKey: Map<string, number[]> }

async function readCurrent(name: TableName): Promise<CurrentRows> {
  const current: CurrentRows = { ids: [], times: [], idsByKey: new Map() }
  const getTime = createClock(name)
  let lastId = -Infinity
  for (;;) {
    const rows = (await (db[name] as Table<RecordRow, number>).where(':id').above(lastId).limit(CHUNK_LENGTH).toArray()) as unknown as Row[]
    rows.forEach((row) => {
      lastId = row.id as number
      current.ids.push(lastId)
      current.times.push(getTime(row))
      const key = getKey(name, row)
      const ids = current.idsByKey.get(key)
      if (ids) ids.push(lastId)
      else current.idsByKey.set(key, [lastId])
    })
    if (rows.length < CHUNK_LENGTH) return current
  }
}

/**
 * Finds the records that are only in the backup. Two records with the same content are two records: each one of the
 * backup needs its own partner.
 */
function matchRows(name: TableName, rows: Row[], { idsByKey }: CurrentRows) {
  const usedCounts = new Map<string, number>()
  const added: Row[] = []
  /** From the ids in the backup to the ones in this browser. */
  const newIds = new Map<unknown, number>()

  rows.forEach((row) => {
    const key = getKey(name, row)
    const usedCount = usedCounts.get(key) ?? 0
    const id = idsByKey.get(key)?.[usedCount]
    if (id === undefined) {
      added.push(row)
      return
    }
    usedCounts.set(key, usedCount + 1)
    newIds.set(row.id, id)
  })
  return { added, newIds }
}

/**
 * The review, the statistics and the places read the records by id, and take that for the order in time. So a record
 * from the backup gets an id between the ones of its neighbours, such as 5.5, and no current record has to change.
 * The others come after the last one, and the database gives them their ids.
 */
function placeRows(rows: Row[], timeOf: (row: Row) => number, { ids, times }: CurrentRows): { row: Row; id?: number }[] {
  const sorted = [...rows].sort((a, b) => timeOf(a) - timeOf(b))
  const placed: { row: Row; id?: number }[] = []
  let position = 0

  for (let start = 0; start < sorted.length; ) {
    const time = timeOf(sorted[start])
    while (position < ids.length && times[position] <= time) position += 1
    if (position === ids.length) return [...placed, ...sorted.slice(start).map((row) => ({ row }))]

    let end = start + 1
    while (end < sorted.length && timeOf(sorted[end]) < times[position]) end += 1

    const before = position > 0 ? ids[position - 1] : 0
    // Never a whole number: a deleted record can come back under its old id.
    const after = Math.min(ids[position], Math.floor(before) + 1)
    // Close together in the middle, so that there is room for another backup on both sides.
    const first = before + (after - before) * 0.375
    const step = (after - before) / 4 / (end - start)
    let last = before
    for (let i = start; i < end; i++) {
      const id = first + step * (i - start + 0.5)
      // Numbers have a limit to how close they can be. A record in the wrong order is better than a lost one.
      const isFree = id > last && id < after
      placed.push(isFree ? { row: sorted[i], id } : { row: sorted[i] })
      if (isFree) last = id
    }
    start = end
  }
  return placed
}

/**
 * The finished words of several backups as one list, to count them. A record that is in two of them counts once, and
 * two records with the same content in one of them count twice.
 */
export function uniteWordRecords(lists: Row[][]): Row[] {
  const counts = new Map<string, number>()
  const united: Row[] = []
  lists.forEach((rows) => {
    const seen = new Map<string, number>()
    rows.forEach((row) => {
      const key = getKey('wordRecords', row)
      const count = (seen.get(key) ?? 0) + 1
      seen.set(key, count)
      if (count <= (counts.get(key) ?? 0)) return
      counts.set(key, count)
      united.push(row)
    })
  })
  return united
}

export type RecordCounts = { current: number; backup: number; added: number }

/** How many records of finished words a merge would bring. */
export async function countNewRecords({ wordRecords }: BackupRecords): Promise<RecordCounts> {
  const current = await readCurrent('wordRecords')
  return { current: current.ids.length, backup: wordRecords.length, added: matchRows('wordRecords', wordRecords, current).added.length }
}

export type MergedRecords = {
  /** The ids of the new records. */
  addedIds: Record<TableName, number[]>
  /** From the ids of the words in the backup to the ones in this browser. */
  wordIds: Map<unknown, number>
}

/** The ids of the finished words, as they are in this browser. */
export const toNewIds = (ids: unknown, wordIds: MergedRecords['wordIds']): number[] =>
  Array.isArray(ids) ? ids.map((id) => wordIds.get(id)).filter((id): id is number => id !== undefined) : []

/** Adds what is only in the backup, in one transaction. The current records are never changed. */
export async function mergeRecords(backup: BackupRecords, onProgress: (progress: number) => void): Promise<MergedRecords> {
  const merged = await db.transaction('rw', db.tables, async () => {
    const addedIds: MergedRecords['addedIds'] = { wordRecords: [], chapterRecords: [], reviewRecords: [] }
    let wordIds: MergedRecords['wordIds'] = new Map()

    for (const name of TABLE_NAMES) {
      const current = await readCurrent(name)
      const { added, newIds } = matchRows(name, backup[name], current)
      const getTime = createClock(name)
      const backupTimes = new Map(backup[name].map((row) => [row, getTime(row)]))
      const placed = placeRows(added, (row) => backupTimes.get(row) ?? 0, current)

      for (let start = 0; start < placed.length; start += CHUNK_LENGTH) {
        const chunk = placed.slice(start, start + CHUNK_LENGTH)
        const rows = chunk.map(({ row, id }) => {
          const content = { ...row }
          delete content.id
          if (name === 'chapterRecords') content.wordRecordIds = toNewIds(content.wordRecordIds, wordIds)
          return id === undefined ? content : { ...content, id }
        })
        // Adding fails when an id is taken, so that nothing can be overwritten.
        const ids = await (db[name] as unknown as Table<Row, number>).bulkAdd(rows, { allKeys: true })
        ids.forEach((id, index) => newIds.set(chunk[index].row.id, id))
        addedIds[name].push(...ids)
        if (name === 'wordRecords') onProgress((start + chunk.length) / placed.length)
      }
      if (name === 'wordRecords') wordIds = newIds
    }
    return { addedIds, wordIds }
  })
  await noteCounts()
  return merged
}

/** Older records have come in or gone out by the choice of the user: the backup folder counts from here. */
async function noteCounts() {
  const ends = readSavedEnds()
  const [words, chapters] = await Promise.all([countUpTo(db.wordRecords, ends.words), countUpTo(db.chapterRecords, ends.chapters)])
  noteRemaining({ words, chapters })
}

/** Takes the records of a merge away again. Practice since then stays. */
export async function removeRecords(addedIds: MergedRecords['addedIds']) {
  await db.transaction('rw', db.tables, async () => {
    for (const name of TABLE_NAMES) await db[name].bulkDelete(addedIds[name])
  })
  await noteCounts()
}
