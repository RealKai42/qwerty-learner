import type { SavedRecord } from '.'
import { db } from '.'
import type { IWordRecord } from './record'

/** The records of the words that are being typed on this page. */
const openIds = new Set<number>()

/** Whether the word of a record is still being typed on this page, so that the record is not the final one. */
export const isOpenDraft = (id: unknown) => openIds.has(id as number)
export const countOpenDrafts = () => openIds.size

/**
 * The record of one word. The word gets it at the first mistake, and later mistakes and the end only change it. The page
 * can close at any time, and not every browser saves what a closing page writes.
 */
export function createWordDraft() {
  let id: number | undefined
  let latest: IWordRecord | undefined
  let savedRecord: IWordRecord | undefined
  let isFinished = false
  /** The write that is not done yet. The next one waits for it, or the first two would both make a record. */
  let pending: Promise<unknown> | undefined

  const put = async (record: IWordRecord) => {
    id = await db.wordRecords.put(id === undefined ? { ...record } : ({ ...record, id } as SavedRecord))
    savedRecord = record
    return id
  }

  /** Writes at once when it can. A page that reads the records right after the last word needs that word too. */
  function enqueue<T>(write: () => Promise<T>): Promise<T> {
    const writing = pending ? pending.then(write) : write()
    const settled: Promise<unknown> = writing
      .catch(() => undefined)
      .then(() => {
        if (id !== undefined) isFinished ? openIds.delete(id) : openIds.add(id)
        if (pending === settled) pending = undefined
      })
    pending = settled
    return writing
  }

  return {
    /** Saves the mistakes so far. */
    keep(record: IWordRecord) {
      if (isFinished) return
      latest = record
      // Not when there is a newer one by then.
      enqueue(async () => (latest === record ? put(record) : undefined)).catch((error) => console.error('保存没打完的单词时出错：', error))
    },
    /** Saves the word at its end, and returns the id of its record. Throws when that fails. */
    finish(record: IWordRecord): Promise<number> {
      isFinished = true
      latest = undefined
      return enqueue(() => put(record))
    },
    /** The mistakes so far, if the database has not confirmed them yet. */
    getUnsaved: () => (latest === savedRecord ? undefined : latest),
    /** The id of the record, once everything until now is saved. `undefined` when there is none. */
    getId: async () => {
      await pending
      return id
    },
  }
}

export type WordDraft = ReturnType<typeof createWordDraft>
