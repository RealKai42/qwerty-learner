import type { SaveRequest, SaveResponse } from './files'
import { getFileName } from './files'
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

async function save({ folder, fileId, mark, spareId, databaseName, extras }: SaveRequest) {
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
    const id = current === undefined || current === mark ? fileId : spareId

    const file = await folder.getFileHandle(getFileName(id), { create: true })
    const writable = await file.createWritable()
    const life = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        showLife()
        controller.enqueue(chunk)
      },
    })
    try {
      await backup.stream().pipeThrough(new CompressionStream('gzip')).pipeThrough(life).pipeTo(writable)
    } catch (error) {
      await writable.abort().catch(() => undefined)
      throw error
    }
    const { size } = await file.getFile()
    if (size === 0) throw new Error('The file is empty')
    return { fileId: id, size, mark: await readMark(file) }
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
