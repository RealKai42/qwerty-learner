import type { ChapterData } from '../../store/type'
import { idDictionaryMap } from '@/resources/dictionary'
import type { LanguageType, Word } from '@/typings'
import type { SavedRecord } from '@/utils/db'
import { db } from '@/utils/db'
import { useEffect, useMemo, useSyncExternalStore } from 'react'

/**
 * Everybody makes a slip now and then. Only a word that went wrong more often than not is worth a note.
 * The first time of each day counts: right after that, or in a loop, the word is still fresh.
 */
const RECENT_TIMES = 5
const MIN_WRONG_TIMES = 3

export type OftenWrong = { total: number; wrong: number }

/** The records of the words from before the practice. They are read when it starts, so that the list has them when it opens. */
let past: { words: Word[]; practiceId: number; records: SavedRecord[] } | undefined
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useLoadPastRecords(words: Word[], practiceId: number) {
  useEffect(() => {
    if (words.length === 0) return
    let isStale = false
    db.wordRecords
      .where('word')
      .anyOf(Array.from(new Set(words.map(({ name }) => name))))
      .toArray()
      .then((records) => {
        if (isStale) return
        past = { words, practiceId, records: records as SavedRecord[] }
        listeners.forEach((listener) => listener())
      })
      .catch((error) => console.error('读取以前的单词记录时出错：', error))
    return () => {
      isStale = true
    }
  }, [words, practiceId])
}

const getDay = (timeStamp: number) => new Date(timeStamp * 1000).toDateString()

/** The words that often went wrong before this practice, by their names. A word that is learned by now has no note any more. */
export function useOftenWrong(
  { words, index, userInputLogs, wordRecordIds }: ChapterData,
  practiceId: number,
  language: LanguageType,
): ReadonlyMap<string, OftenWrong> {
  const loaded = useSyncExternalStore(subscribe, () => past)
  const records = loaded?.words === words && loaded.practiceId === practiceId ? loaded.records : undefined
  const currentWord = words[index]?.name
  const hasMistake = userInputLogs[index]?.wrongCount > 0

  return useMemo(() => {
    const result = new Map<string, OftenWrong>()
    if (!records) return result
    const thisPractice = new Set(wordRecordIds)
    const today = getDay(Date.now() / 1000)
    const days = new Map<string, Map<string, SavedRecord>>()
    const sorted = records.slice().sort((a, b) => a.timeStamp - b.timeStamp || a.id - b.id)
    sorted.forEach((record, i) => {
      const dict = idDictionaryMap[record.dict]
      if (thisPractice.has(record.id) || (dict && dict.language !== language)) return
      const day = getDay(record.timeStamp)
      // The mistakes in the word on show are in the database before its end, and the practice does not know that record.
      // After a refresh in the middle of the word, it does not know the mistakes either, and the record has no times yet.
      const isUnfinished =
        record.word === currentWord &&
        day === today &&
        (hasMistake || (record.wrongCount > 0 && record.timing.length < record.word.length - 1)) &&
        !sorted.slice(i + 1).some(({ word }) => word === record.word)
      if (isUnfinished) return
      const ofWord = days.get(record.word) ?? new Map<string, SavedRecord>()
      if (!ofWord.has(day)) ofWord.set(day, record)
      days.set(record.word, ofWord)
    })
    days.forEach((ofWord, name) => {
      const recent = Array.from(ofWord.values()).slice(-RECENT_TIMES)
      const wrong = recent.filter(({ wrongCount }) => wrongCount > 0).length
      if (wrong >= MIN_WRONG_TIMES) result.set(name, { total: recent.length, wrong })
    })
    return result
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [records, wordRecordIds.length, currentWord, hasMistake, language])
}
