import { db } from '.'
import { getCurrentDate, recordDataAction } from '..'
import { readRows } from './backup-rows'
import { countRecords } from './count'
import { knownWordsDB } from './known-words'
import type { BackupRecords, RecordCounts } from './merge-records'
import { countNewRecords, mergeRecords, removeRecords, toNewIds } from './merge-records'
import type { IWordBookEntry } from './record'
import type { ISentenceRecord } from './sentences'
import { addMissingSentences, findMissingSentences, parseSentences, readAllSentences, removeSentences } from './sentences'
import { addMissingWords, entryKey, removeAddedWords, wordBookDB } from './word-book'
import { countOpenDrafts, isOpenDraft } from './wordDraft'
import { getRecordedPlace } from '@/pages/Gallery-N/hooks/useDictPlace'
import { backupInfoAtom } from '@/store/backupInfoAtom'
import type { BackupState } from '@/store/backupStateAtom'
import {
  applyPlaceAtom,
  applySettingsAtom,
  detachReviewAtom,
  getBackupPlacesAtom,
  mergePlacesAtom,
  parseBackupState,
  readSettings,
} from '@/store/backupStateAtom'
import { resetSchedule } from '@/utils/review'
import { getDefaultStore } from 'jotai'

/** The library expects a global `regeneratorRuntime`, which no browser has. */
async function loadExportImport() {
  await import('regenerator-runtime/runtime')
  await import('dexie-export-import')
}

export type ExportProgress = {
  totalRows?: number
  completedRows: number
  done: boolean
}

/** Where the user is in each dictionary, for a backup. */
async function readPlaces() {
  const { current, places } = getDefaultStore().get(getBackupPlacesAtom)
  if (!current) return { places }
  // The time of the last practice, not of the backup. Otherwise the backup of a computer that was not used for months
  // would count as newer than the practice on another one.
  const leftAt = (await getRecordedPlace(current.dictId))?.time ?? 0
  return {
    currentDict: current.dictId,
    places: { ...places, [current.dictId]: { chapter: current.chapter, progress: current.progress, leftAt } },
  }
}

export async function exportDatabase(callback: (exportProgress: ExportProgress) => boolean) {
  const [pako, { saveAs }] = await Promise.all([import('pako'), import('file-saver'), loadExportImport()])

  const blob = await db.export({
    // A word that is not finished still changes. Merging the backup later would bring back its first mistakes as another word.
    filter: (table, row) => table !== 'wordRecords' || !isOpenDraft(row.id),
    progressCallback: ({ totalRows, completedRows, done }) => {
      return callback({ totalRows, completedRows, done })
    },
  })
  const [backupCount, wordCount, chapterCount] = await Promise.all([countRecords(), db.wordRecords.count(), db.chapterRecords.count()])

  // Everything that is not in the database of the records travels as extra fields, which older versions ignore.
  const [wordBook, knownWords, sentences, places] = await Promise.all([
    wordBookDB.words.toArray(),
    knownWordsDB.words.toArray(),
    readAllSentences(),
    readPlaces(),
  ])
  const exportedAt = Date.now()
  const json = JSON.stringify({
    ...JSON.parse(await blob.text()),
    wordBook,
    knownWords,
    sentences,
    ...places,
    settings: readSettings(),
    exportedAt,
  })
  const compressed = pako.gzip(json)
  const compressedBlob = new Blob([compressed])
  const currentDate = getCurrentDate()
  saveAs(compressedBlob, `Qwerty-Learner-User-Data-${currentDate}.gz`)
  getDefaultStore().set(backupInfoAtom, { backupAt: exportedAt, backupCount })
  recordDataAction({ type: 'export', size: compressedBlob.size, wordCount, chapterCount })
}

export type Backup = {
  fileName: string
  size: number
  records: BackupRecords
  wordBook: IWordBookEntry[]
  knownWords: IWordBookEntry[]
  sentences: ISentenceRecord[]
  /** Missing in a backup from before the places and settings were part of it. */
  state?: BackupState
  /** In milliseconds. Missing in an older backup. */
  exportedAt?: number
}

/** Let the user choose a file. Nothing happens when they close the picker. */
export function pickBackupFile(onPick: (file: File) => void) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'application/gzip'
  input.addEventListener('change', () => {
    const file = input.files?.[0]
    if (file) onPick(file)
  })
  input.click()
}

/** The words of a list in the backup. An older backup does not have every list. */
function readWords(words: unknown): IWordBookEntry[] {
  if (!Array.isArray(words)) return []
  // A word without its key can't be saved, and one without its meanings can't be shown.
  const isWord = (word: Partial<IWordBookEntry> | null) =>
    [word?.language, word?.name, word?.notation].every((part) => typeof part === 'string') && Array.isArray(word?.trans)
  if (!words.every(isWord)) throw new Error('The backup has a broken word')
  return words
}

/** Read and check a backup without changing any data. Throws when the file is not a complete backup. */
export async function readBackup(file: File): Promise<Backup> {
  const pako = await import('pako')
  const json = pako.ungzip(await file.arrayBuffer(), { to: 'string' })
  const content = JSON.parse(json)
  if (content?.formatName !== 'dexie' || content.data?.databaseName !== db.name || !Array.isArray(content.data.data)) {
    throw new Error('The file is not a backup of this site')
  }
  const tables = readRows(content.data.data)
  const rowsOf = (name: keyof BackupRecords) => tables.find(({ tableName }) => tableName === name)?.rows ?? []

  return {
    fileName: file.name,
    size: file.size,
    records: { wordRecords: rowsOf('wordRecords'), chapterRecords: rowsOf('chapterRecords'), reviewRecords: rowsOf('reviewRecords') },
    wordBook: readWords(content.wordBook),
    knownWords: readWords(content.knownWords),
    sentences: parseSentences(content.sentences),
    state: parseBackupState(content),
    exportedAt: typeof content.exportedAt === 'number' ? content.exportedAt : undefined,
  }
}

export type MergePreview = RecordCounts & {
  /** Whether this browser has nothing that was practiced. */
  isEmpty: boolean
  newSavedWords: number
  newKnownWords: number
  newSentences: number
}

/** What the backup would bring, without changing anything. */
export async function previewMerge({ records, wordBook, knownWords, sentences }: Backup): Promise<MergePreview> {
  const countMissing = async (table: typeof wordBookDB.words, entries: IWordBookEntry[]) => {
    const keys = new Set((await table.toCollection().primaryKeys()).map((key) => JSON.stringify(key)))
    return new Set(entries.map((entry) => JSON.stringify(entryKey(entry.language, entry))).filter((key) => !keys.has(key))).size
  }
  const [counts, total, newSavedWords, newKnownWords, missingSentences] = await Promise.all([
    countNewRecords(records),
    countRecords(),
    countMissing(wordBookDB.words, wordBook),
    countMissing(knownWordsDB.words, knownWords),
    findMissingSentences(sentences),
  ])
  return { ...counts, isEmpty: total === countOpenDrafts(), newSavedWords, newKnownWords, newSentences: missingSentences.length }
}

export type MergeResult = {
  addedCount: number
  addedSentenceCount: number
  /** Missing when the backup has nothing new. */
  undo?: () => Promise<void>
}

/** The state with the ids that the finished words of a chapter in progress have in this browser. */
function withNewIds(state: BackupState, wordIds: Map<unknown, number>): BackupState {
  const places = Object.entries(state.places).map(([dictId, place]) => {
    const stats = place.progress?.stats
    if (!place.progress || !stats) return [dictId, place]
    const wordRecordIds = toNewIds(stats.wordRecordIds, wordIds)
    return [dictId, { ...place, progress: { ...place.progress, stats: { ...stats, wordRecordIds } } }]
  })
  return { ...state, places: Object.fromEntries(places) }
}

/**
 * Adds what is only in the backup. The current records and words are never changed or removed, so whatever stops this
 * halfway, nothing is lost, and the same backup can be merged again.
 */
export async function mergeBackup(
  backup: Backup,
  { isTakingState, onProgress }: { isTakingState: boolean; onProgress: (progress: number) => void },
): Promise<MergeResult> {
  const store = getDefaultStore()
  const wasEmpty = (await countRecords()) === 0
  const undos: (() => unknown)[] = []
  // The last change first. Each step can run twice, so a failed undo can be tried again.
  const undo = async () => {
    for (const step of [...undos].reverse()) await step()
  }

  try {
    const { addedIds, wordIds } = await mergeRecords(backup.records, onProgress)
    if (Object.values(addedIds).some((ids) => ids.length > 0)) {
      undos.push(async () => {
        await removeRecords(addedIds)
        resetSchedule()
      })
    }
    resetSchedule()
    store.set(detachReviewAtom, addedIds.reviewRecords)

    for (const [table, entries] of [
      [wordBookDB.words, backup.wordBook],
      [knownWordsDB.words, backup.knownWords],
    ] as const) {
      const added = await addMissingWords(table, entries)
      if (added.length > 0) undos.push(() => removeAddedWords(table, added))
    }

    const addedSentences = await addMissingSentences(backup.sentences)
    if (addedSentences.length > 0) undos.push(() => removeSentences(addedSentences))

    if (backup.state) {
      const state = withNewIds(backup.state, wordIds)
      const undoPlaces = store.set(mergePlacesAtom, state)
      if (undoPlaces) undos.push(undoPlaces)
      if (isTakingState) {
        const undoPlace = store.set(applyPlaceAtom, state)
        if (undoPlace) undos.push(undoPlace)
        undos.push(store.set(applySettingsAtom, state))
      }
    }

    const [total, wordCount, chapterCount] = await Promise.all([countRecords(), db.wordRecords.count(), db.chapterRecords.count()])
    // The file is then a backup of everything that is here.
    if (wasEmpty && total > 0 && backup.exportedAt) {
      const { backupAt, backupCount } = store.get(backupInfoAtom)
      store.set(backupInfoAtom, { backupAt: backup.exportedAt, backupCount: total })
      undos.push(() => store.set(backupInfoAtom, { backupAt, backupCount }))
    }
    recordDataAction({ type: 'import', size: backup.size, wordCount, chapterCount })
    return { addedCount: addedIds.wordRecords.length, addedSentenceCount: addedSentences.length, undo: undos.length > 0 ? undo : undefined }
  } catch (error) {
    await undo()
    throw error
  }
}
