import { db } from '@/utils/db'
import { useEffect, useState } from 'react'

/** How often each chapter of the dictionary was finished. */
export function useChapterPracticeCounts(dict: string): Map<number, number> | undefined {
  const [counts, setCounts] = useState<Map<number, number>>()

  useEffect(() => {
    let isStale = false
    db.chapterRecords
      .where({ dict })
      .toArray()
      .catch(() => [])
      .then((records) => {
        const result = new Map<number, number>()
        records.forEach(({ chapter }) => chapter !== null && result.set(chapter, (result.get(chapter) ?? 0) + 1))
        if (!isStale) setCounts(result)
      })
    return () => {
      isStale = true
    }
  }, [dict])

  return counts
}
