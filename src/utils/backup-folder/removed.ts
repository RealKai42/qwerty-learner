import { safeStorage } from '@/utils/safeStorage'

/**
 * The file in the folder is never replaced by one with fewer records, because records do not get fewer by themselves.
 * The few places where the user takes records away say so here, and only that many may be missing.
 */
export const RECORD_KINDS = ['words', 'chapters', 'sentences', 'articles'] as const
export type RecordKind = (typeof RECORD_KINDS)[number]
export type RecordCounts = Record<RecordKind, number>

const KEY = 'backupFolderRemoved'
const META_KEY = 'backupFolder'

export function readRemoved(): RecordCounts {
  const removed: RecordCounts = { words: 0, chapters: 0, sentences: 0, articles: 0 }
  try {
    const saved = JSON.parse(safeStorage.getItem(KEY) ?? '{}')
    for (const kind of RECORD_KINDS) if (Number.isInteger(saved?.[kind]) && saved[kind] > 0) removed[kind] = saved[kind]
  } catch {
    // Then nothing was removed, and a file too many is written.
  }
  return removed
}

/** The user has taken this many records away. */
export function noteRemoved(counts: Partial<RecordCounts>) {
  // Without a folder, nobody would ever read it.
  if (safeStorage.getItem(META_KEY) === null) return
  const removed = readRemoved()
  for (const kind of RECORD_KINDS) removed[kind] += Math.max(0, counts[kind] ?? 0)
  safeStorage.setItem(KEY, JSON.stringify(removed))
}

/** The file has been written without them. Without an argument, all of it is forgotten. */
export function forgetRemoved(saved?: RecordCounts) {
  if (!saved) return safeStorage.removeItem(KEY)
  const removed = readRemoved()
  for (const kind of RECORD_KINDS) removed[kind] = Math.max(0, removed[kind] - saved[kind])
  if (RECORD_KINDS.every((kind) => removed[kind] === 0)) safeStorage.removeItem(KEY)
  else safeStorage.setItem(KEY, JSON.stringify(removed))
}
