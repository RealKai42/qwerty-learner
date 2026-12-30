import type { Dictionary, Word } from '@/typings'
import { db, subscribeToLateMistakes } from '@/utils/db'
import type { WordRecord } from '@/utils/db/record'
import { getCurrentName } from '@/utils/renamedWords'
import { wordListFetcher } from '@/utils/wordListFetcher'
import { findByName } from '@/utils/writtenWord'
import { useEffect, useState } from 'react'
import useSWR from 'swr'

type groupRecord = {
  word: string
  records: WordRecord[]
}

export type TErrorWordData = {
  word: string
  originData: Word
  /** Of all words with this name, see `findByName`. */
  notation?: string
  trans: string[]
  errorCount: number
  errorChar: string[]
  latestErrorTime: number
}

export default function useErrorWordData(dict: Dictionary, reload: boolean) {
  const { data: wordList, error, isLoading } = useSWR(dict?.url, wordListFetcher)

  const [errorWordData, setErrorData] = useState<TErrorWordData[]>([])

  const [lateCount, setLateCount] = useState(0)
  useEffect(() => subscribeToLateMistakes(() => setLateCount((count) => count + 1)), [])

  useEffect(() => {
    if (!wordList) return

    db.wordRecords
      .where('wrongCount')
      .above(0)
      .filter((record) => record.dict === dict.id)
      .toArray()
      .then((records) => {
        const groupRecords: groupRecord[] = []

        records.forEach((record) => {
          const word = getCurrentName(dict.id, record.word)
          let groupRecord = groupRecords.find((g) => g.word === word)
          if (!groupRecord) {
            groupRecord = { word, records: [] }
            groupRecords.push(groupRecord)
          }
          groupRecord.records.push(record as WordRecord)
        })

        const res: TErrorWordData[] = []

        groupRecords.forEach((groupRecord) => {
          // The positions belong to the spelling in the record, which may have been corrected since.
          const errorLetters = new Map<string, { letter: string; index: number; count: number }>()
          groupRecord.records.forEach((record) => {
            for (const index in record.mistakes) {
              const mistakes = record.mistakes[index]
              if (mistakes.length > 0) {
                const letter = record.word[Number(index)]
                const old = errorLetters.get(index + letter)
                errorLetters.set(index + letter, { letter, index: Number(index), count: (old?.count ?? 0) + mistakes.length })
              }
            }
          })

          const found = findByName(wordList, groupRecord.word)
          if (!found) return

          const errorData: TErrorWordData = {
            word: groupRecord.word,
            originData: found.word,
            notation: found.notation,
            trans: found.trans,
            errorCount: groupRecord.records.reduce((acc, cur) => {
              acc += cur.wrongCount
              return acc
            }, 0),
            errorChar: Array.from(errorLetters.values())
              .sort((a, b) => b.count - a.count || a.index - b.index)
              .map(({ letter }) => letter),

            latestErrorTime: groupRecord.records.reduce((acc, cur) => {
              acc = Math.max(acc, cur.timeStamp)
              return acc
            }, 0),
          }
          res.push(errorData)
        })

        setErrorData(res)
      })
      .catch((error) => console.error('读取错词时出错：', error))
  }, [dict.id, wordList, reload, lateCount])

  return { errorWordData, isLoading, error }
}
