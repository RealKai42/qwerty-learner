import type { SaveRequest, SaveResponse } from './files'
import { NOTE, NOTE_NAME, getFileName, isBackupFileName } from './files'
import { db } from '@/utils/db'
import type { Backup } from '@/utils/db/data-export'
import { readBackup, readBackupExtras } from '@/utils/db/data-export'
import { knownWordsDB } from '@/utils/db/known-words'
import { sentenceDB } from '@/utils/db/sentences'
import { wordBookDB } from '@/utils/db/word-book'
import { safeStorage } from '@/utils/safeStorage'
import Dexie from 'dexie'
import type { Table } from 'dexie'
import { atom, getDefaultStore } from 'jotai'

/**
 * The practice records live in the browser, and go when the browser is cleared or removed. Here the site also keeps
 * them in a folder that the user has chosen, which lasts. The browser stays the place that the site reads from.
 */

export const isFolderSupported = () => typeof window.showDirectoryPicker === 'function' && typeof CompressionStream === 'function'

export type FolderStatus =
  /** No folder is chosen. */
  | 'off'
  | 'on'
  /** The browser asks the user again before the site may write. That takes a click. */
  | 'paused'
  /** The folder was removed, renamed or moved. */
  | 'missing'
  /** Writing has failed several times in a row. */
  | 'failed'

export type FolderState = { status: FolderStatus; folderName?: string; savedAt?: number; isSaving?: boolean }

/** What all tabs know about the file. */
type Meta = {
  folderName: string
  fileId: string
  savedAt?: number
  /** What the file has, to see whether there is anything new. */
  saved?: string
  savedWords?: number
  failures?: number
}

const META_KEY = 'backupFolder'
const FOLDER_KEY = 'folder'
const LOCK_NAME = 'qwerty-backup-folder'
/** A file is not replaced by one with far fewer records. */
const MIN_WORDS_TO_KEEP = 100
const MAX_FAILURES = 3

class FolderDB extends Dexie {
  folders!: Table<FileSystemDirectoryHandle, string>

  constructor() {
    super('BackupFolderDB')
    this.version(1).stores({ folders: '' })
  }
}
const folderDB = new FolderDB()

function readMeta(): Meta | undefined {
  try {
    const meta = JSON.parse(safeStorage.getItem(META_KEY) ?? 'null')
    return typeof meta?.fileId === 'string' && typeof meta.folderName === 'string' ? meta : undefined
  } catch {
    return undefined
  }
}

function writeMeta(meta: Meta | undefined) {
  if (meta) safeStorage.setItem(META_KEY, JSON.stringify(meta))
  else safeStorage.removeItem(META_KEY)
}

const createFileId = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (part) => (part % 36).toString(36)).join('')

// Until the browser has said whether the site may write, a chosen folder counts as waiting for the user.
const stateAtom = atom<FolderState>(
  isFolderSupported() && readMeta() ? { status: 'paused', folderName: readMeta()?.folderName } : { status: 'off' },
)
export const folderStateAtom = atom((get) => get(stateAtom))

const store = getDefaultStore()
const setState = (update: Partial<FolderState>) => store.set(stateAtom, { ...store.get(stateAtom), ...update })

/** Shows what the storage says, which another tab may have changed. */
function showMeta(status?: FolderStatus) {
  const meta = readMeta()
  if (!meta) return setState({ status: 'off', folderName: undefined, savedAt: undefined })
  const current = store.get(stateAtom).status
  setState({ status: status ?? (current === 'off' ? 'paused' : current), folderName: meta.folderName, savedAt: meta.savedAt })
}

async function readFolder(): Promise<FileSystemDirectoryHandle | undefined> {
  return readMeta() ? folderDB.folders.get(FOLDER_KEY) : undefined
}

let isWatching = false

/** Call this when the site opens. */
export async function initFolderBackup() {
  if (!isFolderSupported() || isWatching) return
  isWatching = true
  // Another tab has chosen or left a folder, or has saved.
  window.addEventListener('storage', ({ key }) => key === META_KEY && checkFolder())
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && isDue && saveToFolder())
  // What was practiced while the site could not write goes to the file now.
  if ((await checkFolder()) === 'on') requestSave(0)
}

/** Looks whether the site may still write to the folder, without asking the user and without writing. */
async function checkFolder(): Promise<FolderStatus | undefined> {
  try {
    const folder = await readFolder()
    if (!folder) {
      // The storage without the folder is of no use.
      if (readMeta()) writeMeta(undefined)
      showMeta()
      return 'off'
    }
    const permission = await folder.queryPermission({ mode: 'readwrite' })
    const { status } = store.get(stateAtom)
    // An error stays until a write works again.
    const next = permission !== 'granted' ? 'paused' : status === 'missing' || status === 'failed' ? status : 'on'
    showMeta(next)
    return next
  } catch (error) {
    console.error('Failed to read the backup folder:', error)
    return undefined
  }
}

/** A plain statement of what there is to save. Settings alone do not count: they go along with the next record. */
async function describeRecords(): Promise<{ description: string; words: number }> {
  const [words, lastWord, chapters, reviews, sentences, savedWords, knownWords] = await Promise.all([
    db.wordRecords.count(),
    db.wordRecords.toCollection().reverse().limit(1).primaryKeys(),
    db.chapterRecords.count(),
    db.reviewRecords.count(),
    sentenceDB.records.count().catch(() => 0),
    wordBookDB.words.count().catch(() => 0),
    knownWordsDB.words.count().catch(() => 0),
  ])
  return { description: [words, lastWord[0] ?? 0, chapters, reviews, sentences, savedWords, knownWords].join(','), words }
}

function runWorker(request: SaveRequest): Promise<number> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    const finish = (settle: () => void) => {
      worker.terminate()
      settle()
    }
    worker.onmessage = ({ data }: MessageEvent<SaveResponse>) =>
      finish(() => ('size' in data ? resolve(data.size) : reject(new DOMException(data.message, data.error))))
    worker.onerror = (event) => finish(() => reject(new Error(event.message || 'The worker failed')))
    worker.postMessage(request)
  })
}

/** One tab at a time, also where the browser has no locks. */
const withLock = <T>(run: () => Promise<T>): Promise<T> => (navigator.locks ? navigator.locks.request(LOCK_NAME, run) : run())

let isDue = false
let dueAt = Infinity
let timer: number | undefined
let running: Promise<void> | undefined
/** When the last write ended, and how long it took. With very many records it takes seconds, and must not run all the time. */
let lastEnd = 0
let lastDuration = 0
const MAX_GAP = 5 * 60_000

/** Saves within this time. An earlier request keeps its time. */
export function requestSave(delay: number) {
  if (store.get(stateAtom).status === 'off') return
  const time = Math.max(Date.now() + delay, lastEnd + Math.min(lastDuration * 10, MAX_GAP))
  if (isDue && dueAt <= time) return
  isDue = true
  dueAt = time
  window.clearTimeout(timer)
  timer = window.setTimeout(() => saveToFolder(), time - Date.now())
}

/** Writes the file when there is something new. Never throws: the records are safe in the browser either way. */
export function saveToFolder(): Promise<void> {
  window.clearTimeout(timer)
  isDue = false
  // What changes during a write is saved by another one after it.
  const previous = running ?? Promise.resolve()
  const next: Promise<void> = previous.then(() => withLock(save)).finally(() => running === next && (running = undefined))
  running = next
  return next
}

async function save() {
  const meta = readMeta()
  if (!meta) return showMeta()
  try {
    const folder = await folderDB.folders.get(FOLDER_KEY)
    if (!folder) return
    if ((await folder.queryPermission({ mode: 'readwrite' })) !== 'granted') return showMeta('paused')

    const { description, words } = await describeRecords()
    if (meta.saved === description && !meta.failures) return showMeta('on')
    if (words === 0 && meta.saved === undefined) return showMeta('on')

    // Far fewer records than before: something is wrong here, so the file from before stays, and a new one begins.
    const isShrunk = (meta.savedWords ?? 0) >= MIN_WORDS_TO_KEEP && words < (meta.savedWords ?? 0) / 2
    const fileId = isShrunk ? createFileId() : meta.fileId

    setState({ isSaving: true })
    const start = Date.now()
    const extras = JSON.stringify(await readBackupExtras()).slice(1, -1)
    await runWorker({ folder, fileName: getFileName(fileId), databaseName: db.name, extras })
    const savedAt = Date.now()
    lastEnd = savedAt
    lastDuration = savedAt - start
    // Another tab may have chosen another folder meanwhile.
    if (readMeta()?.fileId === meta.fileId) writeMeta({ ...meta, fileId, savedAt, saved: description, savedWords: words, failures: 0 })
    showMeta('on')
  } catch (error) {
    console.error('Failed to save to the folder:', error)
    const name = (error as Partial<DOMException>).name
    if (name === 'NotAllowedError' || name === 'SecurityError') return showMeta('paused')
    if (name === 'NotFoundError') return showMeta('missing')
    // A full disk, or a file that another program holds. The next record tries again.
    const current = readMeta()
    const failures = (current?.failures ?? 0) + 1
    if (current?.fileId === meta.fileId) writeMeta({ ...current, failures })
    showMeta(failures >= MAX_FAILURES ? 'failed' : undefined)
  } finally {
    setState({ isSaving: false })
  }
}

/** Opens the picker of the browser. Returns nothing when the user closes it. Call this from a click. */
export async function pickFolder(): Promise<FileSystemDirectoryHandle | undefined> {
  try {
    return await window.showDirectoryPicker?.({ id: 'qwerty-learner', mode: 'readwrite', startIn: 'documents' })
  } catch (error) {
    if ((error as Partial<DOMException>).name === 'AbortError') return undefined
    throw error
  }
}

/** From now on, the records are saved to this folder. Throws when the site can't write there. */
export async function connectFolder(folder: FileSystemDirectoryHandle) {
  if ((await folder.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new DOMException('No permission', 'NotAllowedError')
  // Fails here, and not later without anyone watching, when the folder can't be written.
  const note = await (await folder.getFileHandle(NOTE_NAME, { create: true })).createWritable()
  await note.write(NOTE)
  await note.close()

  // The same file again when the user chooses the folder that is already in use.
  const old = readMeta()
  const oldFolder = await readFolder().catch(() => undefined)
  const isSame = old !== undefined && oldFolder !== undefined && (await oldFolder.isSameEntry(folder).catch(() => false))
  await folderDB.folders.put(folder, FOLDER_KEY)
  writeMeta(isSame ? old : { folderName: folder.name, fileId: createFileId() })
  showMeta('on')
  await saveToFolder()
}

/** Asks the browser for the permission again. Call this from a click. Returns whether the user has given it. */
export async function resumeFolder(): Promise<boolean> {
  const folder = await readFolder()
  if (!folder) {
    showMeta()
    return false
  }
  const isGranted = (await folder.requestPermission({ mode: 'readwrite' })) === 'granted'
  if (isGranted) {
    showMeta('on')
    await saveToFolder()
  }
  return isGranted
}

/** Stops saving. The files in the folder stay. */
export async function disconnectFolder() {
  window.clearTimeout(timer)
  isDue = false
  writeMeta(undefined)
  showMeta()
  await folderDB.folders.delete(FOLDER_KEY).catch(() => undefined)
}

export type FolderBackups = { backups: Backup[]; unreadableCount: number }

/** The backups in the folder: the ones that the site has saved there, and the ones that the user has put there. */
export async function readFolderBackups(folder: FileSystemDirectoryHandle): Promise<FolderBackups> {
  const found: FolderBackups = { backups: [], unreadableCount: 0 }
  for await (const entry of folder.values()) {
    if (entry.kind !== 'file' || !isBackupFileName(entry.name)) continue
    try {
      found.backups.push(await readBackup(await entry.getFile()))
    } catch (error) {
      console.error('Failed to read a backup:', entry.name, error)
      found.unreadableCount += 1
    }
  }
  return found
}
