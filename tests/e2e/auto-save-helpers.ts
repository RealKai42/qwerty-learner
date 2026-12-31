import type { BackupFile, Row } from './backup-helpers'
import { START, wordRecord, writeData } from './backup-helpers'
import { type Page, expect, readWord, showMistakes } from './setup'

export const FOLDER = 'QwertyLearner'

/** No invitation to donate can come today. */
const QUIET = { supports: [], shown: {}, lastShownAt: Date.now() - 86_400_000, dismissals: 3, deferrals: 0 }

/**
 * The picker of the browser can't be driven, so it gives a folder in the private file system of the site. That is the
 * same kind of folder, with the same way of writing. It survives when the databases and the storage are cleared, as a
 * folder of the user does.
 */
export async function stubPicker(page: Page, { permission = 'granted' }: { permission?: 'granted' | 'prompt' } = {}) {
  await page.addInitScript(
    ({ name, permission }) => {
      let chosen: string = name
      const control = { answer: 'granted' as string, asked: 0, permission }
      Object.assign(window, {
        __folder: control,
        __choose: (next: string) => (chosen = next),
        showDirectoryPicker: async () => {
          control.permission = 'granted'
          return (await navigator.storage.getDirectory()).getDirectoryHandle(chosen, { create: true })
        },
      })
      // What the browser says about a folder from an earlier visit.
      FileSystemHandle.prototype.queryPermission = async () => control.permission
      FileSystemHandle.prototype.requestPermission = async () => {
        control.asked += 1
        if (control.permission !== 'granted') control.permission = control.answer
        return control.permission
      }
    },
    { name: FOLDER, permission },
  )
}

export type FolderFile = { name: string; size: number; backup?: BackupFile }

/** The files in a folder, with the content of the backups. */
export const readFolder = (page: Page, name = FOLDER): Promise<FolderFile[]> =>
  page.evaluate(async (name) => {
    const files: { name: string; size: number; backup?: never }[] = []
    let folder: FileSystemDirectoryHandle
    try {
      folder = await (await navigator.storage.getDirectory()).getDirectoryHandle(name)
    } catch {
      return files
    }
    for await (const entry of (folder as unknown as { values(): AsyncIterable<FileSystemFileHandle> }).values()) {
      // The temporary file of a write that is going on comes and goes.
      if (entry.kind !== 'file' || entry.name.endsWith('.crswap')) continue
      let file = await entry.getFile()
      // The site can put a new version in its place between the two, and the file from before can't be read any more.
      const content = await file.arrayBuffer().catch(async () => {
        file = await entry.getFile()
        return file.arrayBuffer()
      })
      let backup
      if (entry.name.endsWith('.gz')) {
        try {
          const stream = new Blob([content]).stream().pipeThrough(new DecompressionStream('gzip'))
          backup = JSON.parse(await new Response(stream).text())
        } catch {
          // Not a backup.
        }
      }
      files.push({ name: entry.name, size: file.size, backup })
    }
    return files.sort((a, b) => (a.name < b.name ? -1 : 1))
  }, name)

const isEarlier = ({ name }: FolderFile) => /-earlier\d\.gz$/.test(name)
/** The backups in a folder, without the earlier versions that the site keeps beside its file. */
export const backupsIn = async (page: Page, name = FOLDER) =>
  (await readFolder(page, name)).filter((file) => file.backup && !isEarlier(file))
/** The earlier versions, the one of about a week ago first. */
export const earlierIn = async (page: Page, name = FOLDER) =>
  (await readFolder(page, name)).filter((file) => file.backup && isEarlier(file))

/** Puts a file into a folder, as if it had been there before. */
export const writeFile = (page: Page, fileName: string, backup: unknown, name = FOLDER) =>
  page.evaluate(
    async ({ name, fileName, json }) => {
      const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle(name, { create: true })
      const file = await folder.getFileHandle(fileName, { create: true })
      const writable = await (file as unknown as { createWritable(): Promise<WritableStream> }).createWritable()
      const body =
        typeof json === 'string' ? new Blob([json]).stream().pipeThrough(new CompressionStream('gzip')) : new Blob(['broken']).stream()
      await body.pipeTo(writable)
    },
    { name, fileName, json: backup === null ? null : JSON.stringify(backup) },
  )

/** What a browser loses when it is cleared. The folder stays. */
export async function clearBrowser(page: Page) {
  await page.evaluate(async () => {
    localStorage.clear()
    const databases = await indexedDB.databases()
    await Promise.all(
      databases.map(
        ({ name }) =>
          new Promise<void>((resolve) => {
            const request = indexedDB.deleteDatabase(name ?? '')
            request.onsuccess = request.onerror = request.onblocked = () => resolve()
          }),
      ),
    )
  })
}

export const mistakes = (words: string[]): Row[] => words.map((word) => wordRecord(word, START, { wrongCount: 1, mistakes: { 0: ['x'] } }))

/** Fills the browser with records, two of them mistakes, and keeps the invitations away. */
export async function seed(page: Page, count: number, storage: Record<string, unknown> = {}) {
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.evaluate((storage) => Object.entries(storage).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value))), {
    donation: QUIET,
    ...storage,
  })
  const rows = Array.from({ length: count - 2 }, (_, i) => wordRecord(`word${i}`, START + i))
  await writeData(page, { wordRecords: [...rows, ...mistakes(['cancel', 'explosive'])] })
}

/** Opens the practice of the two mistakes. */
export async function openMistakes(page: Page) {
  await showMistakes(page)
  await page.goto('/error-book')
  await page.getByRole('button', { name: '开始练习' }).click()
  await expect.poll(() => readWord(page)).not.toBe('')
}

/** Practices the two mistakes to the end, which is a finished chapter. */
export async function finishChapter(page: Page) {
  await openMistakes(page)
  await typeMistakes(page)
}

/** Types the two mistakes to the end. */
export async function typeMistakes(page: Page) {
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  const first = await readWord(page)
  await page.keyboard.type(first, { delay: 40 })
  await expect.poll(() => readWord(page)).not.toBe(first)
  await page.keyboard.type(await readWord(page), { delay: 40 })
  await expect(page.getByRole('region', { name: '练习结果' })).toBeVisible()
}

/** The dialog itself has no size, so look at its title to see whether it is open. */
export const autoSaveDialog = (page: Page) => page.getByRole('dialog', { name: /^(自动保存|找回练习记录)$/ })
export const dialogTitle = (page: Page) => page.getByRole('heading', { name: /^(自动保存|找回练习记录)$/ })
export const meta = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('backupFolder') ?? 'null'))
/** Changes that, in the storage and in the copy beside the folder. */
export const setMeta = (page: Page, meta: unknown) =>
  page.evaluate(async (meta) => {
    localStorage.setItem('backupFolder', JSON.stringify(meta))
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('BackupFolderDB')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('folders', 'readwrite')
      transaction.objectStore('folders').put(meta, 'meta')
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
    })
    database.close()
  }, meta)
