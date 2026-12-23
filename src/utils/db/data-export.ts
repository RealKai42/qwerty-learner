import { db } from '.'
import { getCurrentDate, recordDataAction } from '..'
import { knownWordsDB, replaceKnownWords } from './known-words'
import type { IWordBookEntry } from './record'
import { replaceWordBook, wordBookDB } from './word-book'
import { resetSchedule } from '@/utils/review'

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

export type ImportProgress = {
  totalRows?: number
  completedRows: number
  done: boolean
}

export async function exportDatabase(callback: (exportProgress: ExportProgress) => boolean) {
  const [pako, { saveAs }] = await Promise.all([import('pako'), import('file-saver'), loadExportImport()])

  const blob = await db.export({
    progressCallback: ({ totalRows, completedRows, done }) => {
      return callback({ totalRows, completedRows, done })
    },
  })
  const [wordCount, chapterCount] = await Promise.all([db.wordRecords.count(), db.chapterRecords.count()])

  // The word book and the known words travel as extra fields, which older versions ignore.
  const [wordBook, knownWords] = await Promise.all([wordBookDB.words.toArray(), knownWordsDB.words.toArray()])
  const json = JSON.stringify({ ...JSON.parse(await blob.text()), wordBook, knownWords })
  const compressed = pako.gzip(json)
  const compressedBlob = new Blob([compressed])
  const currentDate = getCurrentDate()
  saveAs(compressedBlob, `Qwerty-Learner-User-Data-${currentDate}.gz`)
  recordDataAction({ type: 'export', size: compressedBlob.size, wordCount, chapterCount })
}

export type Backup = {
  fileName: string
  size: number
  json: string
  wordRecordCount: number
  /** Missing in a backup from before the word book. */
  wordBook?: IWordBookEntry[]
  /** Missing in a backup from before the known words. */
  knownWords?: IWordBookEntry[]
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

/** Read and check a backup without changing any data. Throws when the file is not a complete backup. */
export async function readBackup(file: File): Promise<Backup> {
  const pako = await import('pako')
  const json = pako.ungzip(await file.arrayBuffer(), { to: 'string' })
  const content = JSON.parse(json)
  const tables = content?.data?.data
  if (content?.formatName !== 'dexie' || content.data?.databaseName !== db.name || !Array.isArray(tables)) {
    throw new Error('The file is not a backup of this site')
  }

  const rows = tables.find(({ tableName }: { tableName: string }) => tableName === 'wordRecords')?.rows ?? []
  return {
    fileName: file.name,
    size: file.size,
    json,
    wordRecordCount: rows.length,
    wordBook: Array.isArray(content.wordBook) ? content.wordBook : undefined,
    knownWords: Array.isArray(content.knownWords) ? content.knownWords : undefined,
  }
}

export async function countCurrentData() {
  const [wordRecordCount, wordBookCount, knownWordCount] = await Promise.all([
    db.wordRecords.count(),
    wordBookDB.words.count(),
    knownWordsDB.words.count(),
  ])
  return { wordRecordCount, wordBookCount, knownWordCount }
}

/** Replace the current data with the backup. */
export async function importBackup({ json, size, wordBook, knownWords }: Backup, callback: (importProgress: ImportProgress) => boolean) {
  await loadExportImport()
  await db.import(new Blob([json]), {
    acceptVersionDiff: true,
    acceptMissingTables: true,
    acceptNameDiff: false,
    acceptChangedPrimaryKey: false,
    overwriteValues: true,
    clearTablesBeforeImport: true,
    progressCallback: ({ totalRows, completedRows, done }) => {
      return callback({ totalRows, completedRows, done })
    },
  })

  resetSchedule()

  // Keep the current words when the backup has none.
  if (wordBook) await replaceWordBook(wordBook)
  if (knownWords) await replaceKnownWords(knownWords)

  const [wordCount, chapterCount] = await Promise.all([db.wordRecords.count(), db.chapterRecords.count()])
  recordDataAction({ type: 'import', size, wordCount, chapterCount })
}
