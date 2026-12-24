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

/** The page came back as it was, so the word goes on and is saved at its end. */
export function forgetInterruptedWord(record: IWordRecord) {
  const json = JSON.stringify(record)
  write(read().filter((item) => JSON.stringify(item) !== json))
}

/** Saves the kept words with `save`. They stay for the next visit when that fails. */
export async function saveInterruptedWords(save: (records: IWordRecord[]) => Promise<unknown>) {
  const records = read()
  if (records.length === 0) return
  // Taken out first, or another tab that opens at the same time would save them too.
  write([])
  try {
    await save(records)
  } catch (error) {
    console.error('保存上次没打完的单词时出错：', error)
    write([...records, ...read()])
  }
}
