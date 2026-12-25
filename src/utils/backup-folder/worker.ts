import type { SaveRequest, SaveResponse } from './files'
import { getEarlierName, getFileName } from './files'
import Dexie from 'dexie'

/**
 * Writes the backup away from the page, so that typing never waits for it, however many records there are.
 * The browser writes to a temporary file and swaps it in at the end: when the page closes halfway, the file from
 * before stays as it was.
 */
const scope = self as unknown as {
  onmessage: (event: MessageEvent<SaveRequest>) => void
  postMessage: (response: SaveResponse) => void
}
const showLife = () => scope.postMessage({ isAlive: true })

/** The size and the last bytes, which in a gzip file are the checksum and the length of the content. */
async function readMark(handle: FileSystemFileHandle): Promise<string> {
  const file = await handle.getFile()
  const end = new Uint8Array(await file.slice(-8).arrayBuffer())
  return `${file.size}:${Array.from(end, (byte) => byte.toString(16).padStart(2, '0')).join('')}`
}

/** The mark of the file in the folder, or nothing when there is none. */
async function readMarkOf(folder: FileSystemDirectoryHandle, fileName: string): Promise<string | undefined> {
  try {
    return await readMark(await folder.getFileHandle(fileName))
  } catch (error) {
    if ((error as Partial<DOMException>).name === 'NotFoundError') return undefined
    throw error
  }
}

async function findFile(folder: FileSystemDirectoryHandle, fileName: string): Promise<File | undefined> {
  try {
    return await (await folder.getFileHandle(fileName)).getFile()
  } catch (error) {
    if ((error as Partial<DOMException>).name === 'NotFoundError') return undefined
    throw error
  }
}

const withLife = () =>
  new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      showLife()
      controller.enqueue(chunk)
    },
  })

async function copyFile(folder: FileSystemDirectoryHandle, from: File, toName: string) {
  const writable = await (await folder.getFileHandle(toName, { create: true })).createWritable()
  try {
    await from.stream().pipeThrough(withLife()).pipeTo(writable)
  } catch (error) {
    await writable.abort().catch(() => undefined)
    throw error
  }
}

/**
 * Keeps the file that is about to be replaced, when the earlier versions are old enough to move on. Returns which of
 * them have got new content.
 */
async function keepEarlier(folder: FileSystemDirectoryHandle, fileId: string, isDue: SaveRequest['isDue']) {
  const kept = { 1: false, 2: false }
  const current = await findFile(folder, getFileName(fileId))
  if (!current || current.size === 0) return kept
  const first = await findFile(folder, getEarlierName(fileId, 1))
  if (first && !isDue[1]) return kept
  // The older one first, so that its content is never in the folder less than once.
  if (first && first.size > 0 && (isDue[2] || !(await findFile(folder, getEarlierName(fileId, 2))))) {
    await copyFile(folder, first, getEarlierName(fileId, 2))
    kept[2] = true
  }
  await copyFile(folder, current, getEarlierName(fileId, 1))
  kept[1] = true
  return kept
}

async function save({ folder, fileId, mark, spareId, databaseName, extras, isDue }: SaveRequest) {
  showLife()
  // The library expects a global `regeneratorRuntime`, which no browser has.
  await import('regenerator-runtime/runtime')
  await import('dexie-export-import')
  showLife()

  // Without a schema, the database opens as the page has made it.
  const db = new Dexie(databaseName)
  try {
    await db.open()
    // Without one long transaction, so that a word that is typed meanwhile is saved at once.
    const records = await db.export({
      noTransaction: true,
      progressCallback: () => {
        showLife()
        return false
      },
    })
    const end = await records.slice(-1).text()
    if (end !== '}') throw new Error('Unexpected end of the export')
    const backup = new Blob([records.slice(0, -1), ',', extras, '}'])

    // The file must be the one that this browser wrote last. It is another one after the profile of the browser went
    // back to an earlier state, or when a copy of the profile writes to the same folder. Then the file may hold what
    // this browser does not have, so it stays, and a new one begins.
    const current = await readMarkOf(folder, getFileName(fileId))
    let id = current === undefined || current === mark ? fileId : spareId

    // The file is not replaced without a copy of it. When the copy can't be made, the new records still must get
    // out of the browser: they go to a new file, and the one from before stays.
    let kept = { 1: false, 2: false }
    if (id === fileId) {
      try {
        kept = await keepEarlier(folder, fileId, isDue)
      } catch (error) {
        console.error('Failed to keep the earlier version:', error)
        id = spareId
      }
    }

    const file = await folder.getFileHandle(getFileName(id), { create: true })
    const writable = await file.createWritable()
    try {
      await backup.stream().pipeThrough(new CompressionStream('gzip')).pipeThrough(withLife()).pipeTo(writable)
    } catch (error) {
      await writable.abort().catch(() => undefined)
      throw error
    }
    const { size } = await file.getFile()
    if (size === 0) throw new Error('The file is empty')
    return { fileId: id, size, mark: await readMark(file), kept }
  } finally {
    db.close()
  }
}

scope.onmessage = async ({ data }) => {
  try {
    scope.postMessage(await save(data))
  } catch (error) {
    const { name = 'Error', message = String(error) } = error as Partial<DOMException>
    scope.postMessage({ error: name, message })
  }
}
