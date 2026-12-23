import type { DictPlace } from '@/store/dictPlaceAtom'
import { currentPlaceAtom, savedPlaceAtom } from '@/store/dictPlaceAtom'
import type { Dictionary } from '@/typings'
import { db } from '@/utils/db'
import { useAtomValue } from 'jotai'
import { useEffect, useState } from 'react'

type RecordedPlace = { chapter: number; time: number }

/**
 * Where the user is in a dictionary, or `undefined` when they have not practiced it.
 * `isLoading` is true until the practice records are read, which know more than the saved place
 * after an import, and for a dictionary from before the places were saved.
 */
export function useDictPlace({ id, chapterCount }: Dictionary): { place: DictPlace | undefined; isLoading: boolean } {
  const current = useAtomValue(currentPlaceAtom)
  const saved = useAtomValue(savedPlaceAtom)(id)
  const [recorded, setRecorded] = useState<RecordedPlace | null>()

  useEffect(() => {
    let isStale = false
    getRecordedPlace(id)
      .catch(() => null)
      .then((place) => {
        if (!isStale) setRecorded(place)
      })
    return () => {
      isStale = true
    }
  }, [id])

  if (current?.dictId === id) return { place: current, isLoading: false }

  const isRecordNewer = !!recorded && (!saved || (saved.leftAt !== undefined && recorded.time > saved.leftAt))
  const place = isRecordNewer ? { chapter: recorded.chapter, progress: null } : saved
  // A dictionary can lose chapters in an update.
  return { place: place && { ...place, chapter: Math.min(place.chapter, chapterCount - 1) }, isLoading: recorded === undefined }
}

/** The chapter after the last finished one, or the last one when it is not finished. */
async function getRecordedPlace(dict: string): Promise<RecordedPlace | null> {
  // Records of one dictionary are in the order of their ids. A review and the word book have the chapter -1.
  const [word, finished] = await Promise.all([
    db.wordRecords
      .where({ dict })
      .reverse()
      .filter(({ chapter }) => (chapter ?? -1) >= 0)
      .first(),
    db.chapterRecords
      .where({ dict })
      .reverse()
      .filter(({ chapter }) => (chapter ?? -1) >= 0)
      .first(),
  ])
  const isFinished = finished && (!word || finished.timeStamp >= word.timeStamp)
  if (isFinished) return { chapter: (finished.chapter ?? 0) + 1, time: finished.timeStamp }
  return word ? { chapter: word.chapter ?? 0, time: word.timeStamp } : null
}
