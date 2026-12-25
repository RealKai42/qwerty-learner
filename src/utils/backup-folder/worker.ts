import type { SaveRequest, SaveResponse } from './files'
import Dexie from 'dexie'

/**
 * Writes the backup away from the page, so that typing never waits for it, however many records there are.
 * The browser writes to a temporary file and swaps it in at the end: when the page closes halfway, the file from
 * before stays as it was.
 */
async function save({ folder, fileName, databaseName, extras }: SaveRequest): Promise<number> {
  // The library expects a global `regeneratorRuntime`, which no browser has.
  await import('regenerator-runtime/runtime')
  await import('dexie-export-import')

  // Without a schema, the database opens as the page has made it.
  const db = new Dexie(databaseName)
  try {
    await db.open()
    // Without one long transaction, so that a word that is typed meanwhile is saved at once.
    const records = await db.export({ noTransaction: true })
    const end = await records.slice(-1).text()
    if (end !== '}') throw new Error('Unexpected end of the export')

    const backup = new Blob([records.slice(0, -1), ',', extras, '}'])
    const file = await folder.getFileHandle(fileName, { create: true })
    const writable = await file.createWritable()
    try {
      await backup.stream().pipeThrough(new CompressionStream('gzip')).pipeTo(writable)
    } catch (error) {
      await writable.abort().catch(() => undefined)
      throw error
    }
    const { size } = await file.getFile()
    if (size === 0) throw new Error('The file is empty')
    return size
  } finally {
    db.close()
  }
}

const scope = self as unknown as {
  onmessage: (event: MessageEvent<SaveRequest>) => void
  postMessage: (response: SaveResponse) => void
}

scope.onmessage = async ({ data }) => {
  try {
    scope.postMessage({ size: await save(data) })
  } catch (error) {
    const { name = 'Error', message = String(error) } = error as Partial<DOMException>
    scope.postMessage({ error: name, message })
  }
}
