import { safeStorage } from '@/utils/safeStorage'
import type { Table } from 'dexie'

/**
 * The file in the folder is never replaced by one with fewer records, because records do not get fewer by themselves.
 * Words and chapters get rising ids, so only the ones up to the last id in the file are counted: new practice does
 * not make up for a loss. The few places where the user takes records away, or brings older ones in, say here how
 * many there are afterwards, and from then on that is the number that must still be there.
 */
export const RECORD_KINDS = ['words', 'chapters', 'sentences', 'articles', 'cards'] as const
export type RecordKind = (typeof RECORD_KINDS)[number]
export type RecordCounts = Record<RecordKind, number>

const KEY = 'backupFolderRemoved'
const META_KEY = 'backupFolder'

export type RecordFloors = Partial<RecordCounts>
/** The ids of the last word and the last chapter in the file. Only records up to them were there to be lost. */
export type SavedEnds = { words?: number; chapters?: number }

/** What the storage says about the file, for the places that take records away. */
export function readSavedEnds(): SavedEnds {
  try {
    const { savedEnds } = JSON.parse(safeStorage.getItem(META_KEY) ?? '{}') ?? {}
    return {
      words: typeof savedEnds?.words === 'number' ? savedEnds.words : undefined,
      chapters: typeof savedEnds?.chapters === 'number' ? savedEnds.chapters : undefined,
    }
  } catch {
    return {}
  }
}

export function readFloors(): RecordFloors {
  const floors: RecordFloors = {}
  try {
    const saved = JSON.parse(safeStorage.getItem(KEY) ?? '{}')
    for (const kind of RECORD_KINDS) if (Number.isInteger(saved?.[kind]) && saved[kind] >= 0) floors[kind] = saved[kind]
  } catch {
    // Then nothing was removed, and a file too many is written.
  }
  return floors
}

/** The user has taken records away or merged older ones in, and this many are there now. */
export function noteRemaining(counts: RecordFloors) {
  // Without a folder, nobody would ever read it.
  if (safeStorage.getItem(META_KEY) === null) return
  safeStorage.setItem(KEY, JSON.stringify({ ...readFloors(), ...counts }))
}

const DICTS_KEY = 'backupFolderRemovedDicts'
/** How many rows each dictionary of the user has. A word that the user removes keeps its row. */
export type DictRows = Record<string, number>

export function readDictFloors(): DictRows {
  try {
    const saved = JSON.parse(safeStorage.getItem(DICTS_KEY) ?? '{}') ?? {}
    return Object.fromEntries(Object.entries(saved).filter((entry): entry is [string, number] => Number.isInteger(entry[1])))
  } catch {
    return {}
  }
}

/** A merge was taken back, and these dictionaries have this many rows now. */
export function noteRemainingDicts(rows: DictRows) {
  if (safeStorage.getItem(META_KEY) === null || Object.keys(rows).length === 0) return
  safeStorage.setItem(DICTS_KEY, JSON.stringify({ ...readDictFloors(), ...rows }))
}

export function forgetDictFloors(saved: DictRows) {
  const left = Object.entries(readDictFloors()).filter(([id, count]) => saved[id] !== count)
  if (left.length === 0) safeStorage.removeItem(DICTS_KEY)
  else safeStorage.setItem(DICTS_KEY, JSON.stringify(Object.fromEntries(left)))
}

/** The file has been written with what was left then. Without an argument, all of it is forgotten. */
export function forgetFloors(saved?: RecordFloors) {
  if (!saved) {
    safeStorage.removeItem(DICTS_KEY)
    return safeStorage.removeItem(KEY)
  }
  const floors = readFloors()
  // What the user has taken away during the write still counts for the next one.
  for (const kind of RECORD_KINDS) if (floors[kind] === saved[kind]) delete floors[kind]
  if (Object.keys(floors).length === 0) safeStorage.removeItem(KEY)
  else safeStorage.setItem(KEY, JSON.stringify(floors))
}

/** How many of the records that the file has are still there. Without a file yet, all of them count. */
export const countUpTo = (table: Table, end: number | undefined): Promise<number> =>
  end === undefined ? table.count() : table.where(':id').belowOrEqual(end).count()
