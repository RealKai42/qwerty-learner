import type { SaveRequest, SaveResponse } from './files'
import { EARLIER_AGES, EARLIER_DAYS, NOTE, NOTE_NAME, isBackupFileName } from './files'
import type { DictRows, RecordCounts, SavedEnds } from './removed'
import { RECORD_KINDS, countUpTo, forgetDictFloors, forgetFloors, readDictFloors, readFloors } from './removed'
import type { BackupInfo } from '@/store/backupInfoAtom'
import { readSettings } from '@/store/backupStateAtom'
import { readRounds } from '@/store/clueGuessAtom'
import { db } from '@/utils/db'
import { articleDB } from '@/utils/db/articles'
import { cardDB } from '@/utils/db/cards'
import { describeCustomDicts } from '@/utils/db/custom-dict-db'
import type { Backup } from '@/utils/db/data-export'
import { readBackup, readBackupExtras, readPlaces } from '@/utils/db/data-export'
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

type EarlierState = { at: number; days: number }

/** What all tabs know about the file. */
type Meta = {
  folderName: string
  fileId: string
  savedAt?: number
  /** What the file has, to see whether there is anything new. */
  saved?: string
  /** How many records the file has. A browser with fewer of them has lost some, and must not replace the file. */
  savedCounts?: RecordCounts
  /** The ids of the last word and the last chapter in it. */
  savedEnds?: SavedEnds
  /** The rows of each dictionary of the user in the file. Missing in a file from before there were any. */
  savedDicts?: DictRows
  /** What the file had at its end after the last write, to know it again. */
  mark?: string
  /** When the earlier versions beside the file got their content, and on how many days there was practice since. */
  earlier?: { day: string; 1: EarlierState; 2: EarlierState }
  failures?: number
}

const META_KEY = 'backupFolder'
const FOLDER_KEY = 'folder'
const LOCK_NAME = 'qwerty-backup-folder'
const META_COPY_KEY = 'meta'
/** A write that gives no sign of life for this long has hung, for example on a folder of a network drive. */
const WORKER_TIMEOUT = 60_000
const MAX_FAILURES = 3

class FolderDB extends Dexie {
  /**
   * The folder, and beside it a copy of what the storage knows, for when only the storage is cleared. Without a folder,
   * the last automatic download, see `downloadBackupIfDue`.
   */
  folders!: Table<FileSystemDirectoryHandle | Meta | BackupInfo, string>

  constructor() {
    super('BackupFolderDB')
    this.version(1).stores({ folders: '' })
  }
}
export const folderDB = new FolderDB()

function readMeta(): Meta | undefined {
  try {
    const meta = JSON.parse(safeStorage.getItem(META_KEY) ?? 'null')
    return typeof meta?.fileId === 'string' && typeof meta.folderName === 'string' ? meta : undefined
  } catch {
    return undefined
  }
}

/** Resolves when the other tabs can read it, see `readLatestMeta`. */
function writeMeta(meta: Meta | undefined): Promise<void> {
  if (meta) safeStorage.setItem(META_KEY, JSON.stringify(meta))
  else safeStorage.removeItem(META_KEY)
  const copy: Promise<unknown> = meta ? folderDB.folders.put(meta, META_COPY_KEY) : folderDB.folders.delete(META_COPY_KEY)
  return copy.then(
    () => undefined,
    (error) => console.error('Failed to keep the state of the backup folder:', error),
  )
}

const isMeta = (value: unknown): value is Meta =>
  typeof (value as Meta | undefined)?.fileId === 'string' && typeof (value as Meta).folderName === 'string'

/**
 * What the last tab has written. The storage reaches the other tabs a moment later, and the lock can be faster. A tab
 * with the state from before does not know the file again that another tab has just replaced, and begins a new one.
 * The database has no such delay.
 */
async function readLatestMeta(): Promise<Meta | undefined> {
  const meta = readMeta()
  if (!meta) return undefined
  const copy = await folderDB.folders.get(META_COPY_KEY).catch(() => undefined)
  // The copy could not be written.
  const isOld = isMeta(copy) && copy.fileId === meta.fileId && (copy.savedAt ?? 0) < (meta.savedAt ?? 0)
  return isMeta(copy) && !isOld ? copy : meta
}

/**
 * The storage can be cleared while the databases stay, for example by a cleaning tool. The folder is still chosen
 * then, and saving must not stop without a word.
 */
async function restoreMeta() {
  if (readMeta()) return
  try {
    const [folder, copy] = await folderDB.folders.bulkGet([FOLDER_KEY, META_COPY_KEY])
    if (folder && isMeta(copy) && !readMeta()) safeStorage.setItem(META_KEY, JSON.stringify(copy))
  } catch (error) {
    console.error('Failed to read the state of the backup folder:', error)
  }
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
  return readMeta() ? (folderDB.folders.get(FOLDER_KEY) as Promise<FileSystemDirectoryHandle | undefined>) : undefined
}

let isWatching = false

/** Call this when the site opens. */
export async function initFolderBackup() {
  if (!isFolderSupported() || isWatching) return
  isWatching = true
  // Another tab has chosen or left a folder, or has saved.
  window.addEventListener('storage', ({ key }) => key === META_KEY && checkFolder())
  // Leaving is the last moment that is sure to come. Whether there is anything new is looked up, which costs little.
  document.addEventListener(
    'visibilitychange',
    () => document.visibilityState === 'hidden' && store.get(stateAtom).status === 'on' && saveToFolder(),
  )
  await restoreMeta()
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

/** A short number for a text, to see whether it has changed. */
function hash(text: string): string {
  let value = 5381
  for (let i = 0; i < text.length; i++) value = ((value * 33) ^ text.charCodeAt(i)) >>> 0
  return value.toString(36)
}

const toId = (value: unknown) => (typeof value === 'number' ? value : undefined)

/**
 * A plain statement of what there is to save. The last word is in it as a whole, because it is written when the first
 * mistake is made and changed when the word is done.
 */
async function describeRecords(): Promise<{
  description: string
  counts: RecordCounts
  ends: SavedEnds
  dictRows: DictRows
  isEmpty: boolean
}> {
  // The ids first, and the numbers up to them: a word that is saved in between must not be counted without its id.
  const [lastWord, lastChapters] = await Promise.all([
    db.wordRecords.toCollection().last(),
    db.chapterRecords.toCollection().reverse().limit(1).primaryKeys(),
  ])
  const ends = { words: toId((lastWord as { id?: unknown } | undefined)?.id), chapters: toId(lastChapters[0]) }
  const [words, chapters, reviews, sentences, articles, texts, articlePlaces, savedWords, knownWords, cards, places] = await Promise.all([
    countUpTo(db.wordRecords, ends.words),
    countUpTo(db.chapterRecords, ends.chapters),
    db.reviewRecords.count(),
    sentenceDB.records.count().catch(() => 0),
    articleDB.records.count().catch(() => 0),
    articleDB.texts.count().catch(() => 0),
    articleDB.progress.toArray().catch(() => []),
    wordBookDB.words.count().catch(() => 0),
    knownWordsDB.words.count().catch(() => 0),
    cardDB.records.count().catch(() => 0),
    readPlaces().catch(() => ({})),
  ])
  // When these can't be read, nothing is written: a file without them would look like a whole one.
  const { note, rows: dictRows } = await describeCustomDicts()
  const clueRounds = readRounds()
  const changing = [lastWord, articlePlaces, places, readSettings(), dictRows, note, clueRounds].map((value) =>
    hash(JSON.stringify(value) ?? ''),
  )
  return {
    description: [words, chapters, reviews, sentences, articles, texts, savedWords, knownWords, cards, ...changing].join(','),
    counts: { words, chapters, sentences, articles, cards },
    ends,
    dictRows,
    isEmpty:
      words + chapters + reviews + sentences + articles + texts + savedWords + knownWords + cards === 0 &&
      Object.keys(dictRows).length + Object.keys(clueRounds).length === 0,
  }
}

type Saved = Extract<SaveResponse, { fileId: string }>

function runWorker(request: SaveRequest): Promise<Saved> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    let timeout: number | undefined
    const finish = (settle: () => void) => {
      window.clearTimeout(timeout)
      worker.terminate()
      settle()
    }
    // Without this, a write that hangs would keep the other tabs from saving as well, and nobody would know.
    const wait = () => {
      window.clearTimeout(timeout)
      timeout = window.setTimeout(() => finish(() => reject(new DOMException('The write gives no answer', 'TimeoutError'))), WORKER_TIMEOUT)
    }
    worker.onmessage = ({ data }: MessageEvent<SaveResponse>) => {
      if ('isAlive' in data) return wait()
      finish(() => ('fileId' in data ? resolve(data) : reject(new DOMException(data.message, data.error))))
    }
    worker.onerror = (event) => finish(() => reject(new Error(event.message || 'The worker failed')))
    wait()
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
  const meta = await readLatestMeta()
  if (!meta) return showMeta()
  try {
    const folder = (await folderDB.folders.get(FOLDER_KEY)) as FileSystemDirectoryHandle | undefined
    if (!folder) return
    if ((await folder.queryPermission({ mode: 'readwrite' })) !== 'granted') return showMeta('paused')

    // The user may take records away, or put them back, while they are counted here. Of the notes about that, only the
    // ones from before the counting are done with after this write. A later one is still needed by the next write.
    const floors = readFloors()
    const dictFloors = readDictFloors()
    const { description, counts, ends, dictRows, isEmpty } = await describeRecords()
    if (meta.saved === description && !meta.failures) return showMeta('on')
    // A file without anything is of no use.
    if (isEmpty && meta.saved === undefined) return showMeta('on')

    // Records do not get fewer by themselves. Fewer of them than the file has, or than there were when the user last
    // took some away or merged some in, means that something went wrong here: the file from before stays, and a new
    // one begins. Of the words and the chapters only the ones up to the last ids in the file are counted, so that new
    // practice can't hide a loss.
    const { savedCounts, savedEnds, savedDicts = {} } = meta
    const [oldWords, oldChapters] = await Promise.all([
      countUpTo(db.wordRecords, savedEnds?.words),
      countUpTo(db.chapterRecords, savedEnds?.chapters),
    ])
    const left: RecordCounts = { ...counts, words: oldWords, chapters: oldChapters }
    // The counts may be from before or from after such a change, so that both numbers are right.
    const laterFloors = readFloors()
    const laterDictFloors = readDictFloors()
    // Each dictionary by itself, so that a new one can't hide that another one is gone.
    const isDictShrunk = Object.entries(savedDicts).some(
      ([id, saved]) => (dictRows[id] ?? 0) < Math.min(dictFloors[id] ?? saved, laterDictFloors[id] ?? saved),
    )
    const isShrunk =
      isDictShrunk ||
      RECORD_KINDS.some((kind) => {
        const saved = savedCounts?.[kind] ?? 0
        return savedCounts !== undefined && left[kind] < Math.min(floors[kind] ?? saved, laterFloors[kind] ?? saved)
      })

    setState({ isSaving: true })
    const start = Date.now()
    const { customDicts, ...others } = await readBackupExtras()
    // They were there a moment ago. A file without them must not count as one that has them.
    if (customDicts.dicts.length < Object.keys(dictRows).length) throw new Error('The dictionaries of the user could not be read')
    const extras = JSON.stringify({ ...others, customDicts }).slice(1, -1)
    const spareId = createFileId()
    // Days with practice since the earlier versions moved on. A new file starts without them.
    const now = Date.now()
    const today = new Date(now).toDateString()
    const { earlier } = meta
    const dayStep = earlier && earlier.day !== today ? 1 : 0
    // A time in the future is of a clock that was wrong, and says nothing.
    const isDue = (number: 1 | 2) =>
      earlier !== undefined &&
      earlier[number].days + dayStep >= EARLIER_DAYS[number] &&
      (earlier[number].at > now || now - earlier[number].at >= EARLIER_AGES[number])
    const move = (number: 1 | 2, isKept: boolean): EarlierState =>
      isKept || !earlier ? { at: now, days: 0 } : { ...earlier[number], days: earlier[number].days + dayStep }
    const saved = await runWorker({
      folder,
      fileId: isShrunk ? spareId : meta.fileId,
      mark: isShrunk ? undefined : meta.mark,
      spareId: isShrunk ? createFileId() : spareId,
      databaseName: db.name,
      isDue: { 1: isDue(1), 2: isDue(2) },
      extras,
    })
    const savedAt = Date.now()
    lastEnd = savedAt
    lastDuration = savedAt - start
    // Another tab may have chosen another folder meanwhile.
    if ((await readLatestMeta())?.fileId === meta.fileId) {
      await writeMeta({
        ...meta,
        fileId: saved.fileId,
        mark: saved.mark,
        savedAt,
        earlier: saved.fileId === meta.fileId ? { day: today, 1: move(1, saved.kept[1]), 2: move(2, saved.kept[2]) } : undefined,
        saved: description,
        savedCounts: counts,
        savedEnds: ends,
        savedDicts: dictRows,
        failures: 0,
      })
      forgetFloors(floors)
      forgetDictFloors(dictFloors)
    }
    showMeta('on')
  } catch (error) {
    console.error('Failed to save to the folder:', error)
    const name = (error as Partial<DOMException>).name
    if (name === 'NotAllowedError' || name === 'SecurityError') return showMeta('paused')
    if (name === 'NotFoundError') return showMeta('missing')
    // A full disk, or a file that another program holds. The next record tries again.
    const current = await readLatestMeta()
    const failures = (current?.failures ?? 0) + 1
    if (current?.fileId === meta.fileId) await writeMeta({ ...current, failures })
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
  if (!isSame) forgetFloors()
  await writeMeta(isSame ? old : { folderName: folder.name, fileId: createFileId() })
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
  // The folder first: a tab that opens right now must not take the copy of the state for a storage that was cleared.
  await folderDB.folders.bulkDelete([FOLDER_KEY, META_COPY_KEY]).catch(() => undefined)
  writeMeta(undefined)
  forgetFloors()
  showMeta()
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
