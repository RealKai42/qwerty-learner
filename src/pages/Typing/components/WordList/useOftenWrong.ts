import type { ChapterData } from '../../store/type'
import { idDictionaryMap } from '@/resources/dictionary'
import type { LanguageType } from '@/typings'
import type { SavedRecord } from '@/utils/db'
import { db } from '@/utils/db'
import { useEffect, useState } from 'react'

/**
 * Everybody makes a slip now and then. Only a word that went wrong more often than not is worth a note.
 * The first time of each day counts: right after that, or in a loop, the word is still fresh.
 */
const RECENT_TIMES = 5
const MIN_WRONG_TIMES = 3

export type OftenWrong = { total: number; wrong: number }

const NONE = new Map<string, OftenWrong>()

/** The words that often went wrong before this practice, by their names. A word that is learned by now has no note any more. */
export function useOftenWrong({ words, index, userInputLogs, wordRecordIds }: ChapterData, language: LanguageType) {
  const [oftenWrong, setOftenWrong] = useState(NONE)

  useEffect(() => {
    if (words.length === 0) return
    let isStale = false
    const thisPractice = new Set(wordRecordIds)
    // The mistakes in the current word are saved already, but the practice does not know the record yet.
    const unfinishedWord = userInputLogs[index]?.wrongCount > 0 ? words[index].name : undefined

    db.wordRecords
      .where('word')
      .anyOf(words.map(({ name }) => name))
      .toArray()
      .then((records) => {
        if (isStale) return
        const past = new Map<string, SavedRecord[]>()
        for (const record of records as SavedRecord[]) {
          const dict = idDictionaryMap[record.dict]
          if (thisPractice.has(record.id) || (dict && dict.language !== language)) continue
          past.set(record.word, [...(past.get(record.word) ?? []), record])
        }
        const result = new Map<string, OftenWrong>()
        past.forEach((all, name) => {
          all.sort((a, b) => a.timeStamp - b.timeStamp || a.id - b.id)
          if (name === unfinishedWord) all.pop()
          const days = new Map<string, SavedRecord>()
          for (const record of all) {
            const day = new Date(record.timeStamp * 1000).toDateString()
            if (!days.has(day)) days.set(day, record)
          }
          const recent = Array.from(days.values()).slice(-RECENT_TIMES)
          const wrong = recent.filter(({ wrongCount }) => wrongCount > 0).length
          if (wrong >= MIN_WRONG_TIMES) result.set(name, { total: recent.length, wrong })
        })
        if (result.size > 0) setOftenWrong(result)
      })
      .catch((error) => console.error('读取以前的单词记录时出错：', error))
    return () => {
      isStale = true
    }
    // The list is a new one each time that it opens, and the practice waits while it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words])

  return oftenWrong
}
