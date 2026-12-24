import type { IWordRecord } from './record'
import { safeStorage } from '@/utils/safeStorage'

const STORAGE_KEY = 'interruptedWords'

function read(): IWordRecord[] {
  try {
    const records = JSON.parse(safeStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(records) ? records : []
  } catch {
    return []
  }
}

function write(records: IWordRecord[]) {
  if (records.length > 0) safeStorage.setItem(STORAGE_KEY, JSON.stringify(records))
  else safeStorage.removeItem(STORAGE_KEY)
}

/**
 * Keeps the mistakes in a word that is on show while the page closes. The database may not get to save them any more.
 * They become a record on the next visit, like the ones of a word that the user leaves for another page.
 */
export function keepInterruptedWord(record: IWordRecord) {
  write([...read(), record])
}

/**
 * The page came back as it was, so the word goes on and is saved at its end.
 * Returns whether the mistakes were still here. If not, another tab has made a record of them.
 */
export function forgetInterruptedWord(record: IWordRecord): boolean {
  const json = JSON.stringify(record)
  const records = read()
  const others = records.filter((item) => JSON.stringify(item) !== json)
  if (others.length === records.length) return false
  write(others)
  return true
}

let hasFailed = false

/** Saves the kept words with `save`. They stay for the next visit when that fails. */
export async function saveInterruptedWords(save: (records: IWordRecord[]) => Promise<unknown>) {
  const records = read()
  if (records.length === 0) return
  // Taken out first, or another tab that opens at the same time would save them too.
  write([])
  try {
    await save(records)
  } catch (error) {
    hasFailed = true
    console.error('保存上次没打完的单词时出错：', error)
    // Other tabs may have failed with the same words, and have put them back already.
    const kept = [...records, ...read()].map((record) => JSON.stringify(record))
    write(Array.from(new Set(kept), (json) => JSON.parse(json)))
  }
}

/**
 * Calls `onKept` when another tab keeps a word while this one is open. A page can still be closing when the next one
 * opens, and then its mistakes come after this page has looked for them.
 */
export function watchInterruptedWords(onKept: () => Promise<void>) {
  let pending = Promise.resolve()
  window.addEventListener('storage', ({ key, newValue }) => {
    if (key !== STORAGE_KEY || !newValue) return
    // Putting the words back after a failure tells the other tabs too. They would hand them to each other for ever,
    // so a tab stops after its first failure. One after the other, or it would not know yet that it has failed.
    pending = pending.then(() => (hasFailed ? undefined : onKept()))
  })
}
