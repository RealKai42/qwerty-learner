import { db } from '@/utils/db'
import { getCurrentName } from '@/utils/renamedWords'
import { useEffect, useState } from 'react'

export function useRevisionWordCount(dictID: string) {
  const [wordCount, setWordCount] = useState<number>(0)

  useEffect(() => {
    const fetchWordCount = async () => {
      const count = await getRevisionWordCount(dictID)
      setWordCount(count)
    }

    if (dictID) {
      fetchWordCount()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dictID])

  return wordCount
}

async function getRevisionWordCount(dict: string): Promise<number> {
  const wordCount = await db.wordRecords
    .where('dict')
    .equals(dict)
    .and((wordRecord) => wordRecord.wrongCount > 0)
    .toArray()
    .then((wordRecords) => new Set(wordRecords.map(({ word }) => getCurrentName(dict, word))).size)
  return wordCount
}
