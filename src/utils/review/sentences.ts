import type { WordSchedule } from './schedule'
import { addRecord, correctTime, sortDueWords, toDay } from './schedule'
import type { ISentenceRecord } from '@/utils/db/sentences'

/** What the records say about the sentences. A sentence goes by its word, because it is the same in every dictionary. */
export type SentenceHistory = {
  schedules: Map<string, WordSchedule>
  /** Typed or skipped at least once. */
  seen: Set<string>
  /** Typed with hidden words, or skipped. */
  finished: Set<string>
  skippedToday: Set<string>
  /** The word that was typed last in each dictionary. */
  lastWords: Map<string, string>
}

/**
 * Worked out from the records and not saved, like the schedule of the words. The sentences have the same days between
 * two reviews, but count for themselves: to type a word is not to remember a sentence.
 */
export function toHistory(records: ISentenceRecord[]): SentenceHistory {
  const now = Math.floor(Date.now() / 1000)
  const today = toDay(new Date())
  const history: SentenceHistory = {
    schedules: new Map(),
    seen: new Set(),
    finished: new Set(),
    skippedToday: new Set(),
    lastWords: new Map(),
  }

  // The clock was wrong for a while. Nothing tells the real time, so these count as long ago, and the sentence is due.
  const sorted = records.map((record) => ({ ...record, timeStamp: Math.min(correctTime(record.timeStamp, 0) ?? 0, now) }))
  // Records of another device come in between.
  sorted.sort((a, b) => a.timeStamp - b.timeStamp || (a.id < b.id ? -1 : 1))

  sorted.forEach(({ word, dict, mode, timeStamp, mistakes, isSkipped }) => {
    const day = toDay(new Date(timeStamp * 1000))
    history.seen.add(word)
    history.lastWords.set(dict, word)
    if (isSkipped || mode !== 'copy') history.finished.add(word)
    if (isSkipped) {
      if (day === today) history.skippedToday.add(word)
      return
    }
    if (mode === 'copy') return

    const old = history.schedules.get(word)
    // Most of the sentence was in view. That does not show that the user still knows it after some days.
    if (mode === 'cloze' && mistakes.length === 0 && old && day > old.lastDay) return
    history.schedules.set(word, addRecord(old, { word, dict, timeStamp, wrongCount: mistakes.length }, 'en'))
  })
  return history
}

/** The sentences to review today, most useful first. */
export function getDueSentences({ schedules, skippedToday }: SentenceHistory): WordSchedule[] {
  const today = toDay(new Date())
  return sortDueWords(Array.from(schedules.values()).filter(({ word, dueDay }) => dueDay <= today && !skippedToday.has(word)))
}

export function countDueTomorrow({ schedules }: SentenceHistory): number {
  const tomorrow = toDay(new Date()) + 1
  return Array.from(schedules.values()).filter(({ dueDay }) => dueDay <= tomorrow).length
}
