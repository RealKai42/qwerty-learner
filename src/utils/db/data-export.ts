import { db } from '.'
import { getCurrentDate, recordDataAction } from '..'
import { readRows } from './backup-rows'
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
  tables: ReturnType<typeof readRows>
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

/** A word without its key can't be saved, and would stop the import after the records are replaced. */
const isWordList = (words: unknown): words is IWordBookEntry[] =>
  Array.isArray(words) && words.every((word) => [word?.language, word?.name, word?.notation].every((part) => typeof part === 'string'))

/** Read and check a backup without changing any data. Throws when the file is not a complete backup. */
export async function readBackup(file: File): Promise<Backup> {
  const pako = await import('pako')
  const json = pako.ungzip(await file.arrayBuffer(), { to: 'string' })
  const content = JSON.parse(json)
  if (content?.formatName !== 'dexie' || content.data?.databaseName !== db.name || !Array.isArray(content.data.data)) {
    throw new Error('The file is not a backup of this site')
  }
  const tables = readRows(content.data.data)

  const { wordBook, knownWords } = content
  if ([wordBook, knownWords].some((words) => Array.isArray(words) && !isWordList(words))) {
    throw new Error('The backup has a broken word')
  }

  return {
    fileName: file.name,
    size: file.size,
    tables,
    wordRecordCount: tables.find(({ tableName }) => tableName === 'wordRecords')?.rows.length ?? 0,
    wordBook: isWordList(wordBook) ? wordBook : undefined,
    knownWords: isWordList(knownWords) ? knownWords : undefined,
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

/** How many records are written between two updates of the progress. */
const CHUNK_LENGTH = 2000

/** Replace the records in one transaction. A broken record, a full disk or a closed page leaves the current ones as they were. */
async function replaceRecords(tables: Backup['tables'], callback: (importProgress: ImportProgress) => boolean) {
  const totalRows = tables.reduce((total, { rows }) => total + rows.length, 0)
  let completedRows = 0

  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) {
      await table.clear()
      const rows = tables.find(({ tableName }) => tableName === table.name)?.rows ?? []
      for (let start = 0; start < rows.length; start += CHUNK_LENGTH) {
        const chunk = rows.slice(start, start + CHUNK_LENGTH)
        await table.bulkPut(chunk)
        completedRows += chunk.length
        callback({ totalRows, completedRows, done: false })
      }
    }
  })
}

/** Replace the current data with the backup. */
export async function importBackup({ tables, size, wordBook, knownWords }: Backup, callback: (importProgress: ImportProgress) => boolean) {
  await replaceRecords(tables, callback)

  resetSchedule()

  // Keep the current words when the backup has none.
  if (wordBook) await replaceWordBook(wordBook)
  if (knownWords) await replaceKnownWords(knownWords)

  const [wordCount, chapterCount] = await Promise.all([db.wordRecords.count(), db.chapterRecords.count()])
  recordDataAction({ type: 'import', size, wordCount, chapterCount })
}
