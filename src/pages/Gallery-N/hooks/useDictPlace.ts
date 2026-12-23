import type { DictPlace } from '@/store/dictPlaceAtom'
import { currentPlaceAtom, savedPlaceAtom } from '@/store/dictPlaceAtom'
import type { Dictionary } from '@/typings'
import { db } from '@/utils/db'
import { useAtomValue } from 'jotai'
import { useEffect, useState } from 'react'

type RecordedPlace = { chapter: number; isFinished: boolean; time: number }

/**
 * Where the user goes on in a dictionary, or `undefined` when they have not practiced it.
 * `isLoading` is true until the practice records are read. They tell whether the chapter is finished, and know more
 * than the saved place after an import, and for a dictionary from before the places were saved.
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

  const isCurrent = current?.dictId === id
  if (isCurrent && current.progress) return { place: current, isLoading: false }
  if (recorded === undefined) return { place: undefined, isLoading: true }

  const isRecordNewer = !isCurrent && recorded && (!saved || (saved.leftAt !== undefined && recorded.time > saved.leftAt))
  const place = isCurrent ? current : isRecordNewer ? { chapter: recorded.chapter, progress: null } : saved
  if (!place) return { place: undefined, isLoading: false }

  const isFinished = !place.progress && !!recorded?.isFinished && recorded.chapter === place.chapter
  // The last chapter has no next one, and a dictionary can lose chapters in an update.
  return { place: { ...place, chapter: Math.min(isFinished ? place.chapter + 1 : place.chapter, chapterCount - 1) }, isLoading: false }
}

/** The chapter of the latest practice, and whether that practice came to its end. */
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
  if (finished && (!word || finished.timeStamp >= word.timeStamp)) {
    return { chapter: finished.chapter ?? 0, isFinished: true, time: finished.timeStamp }
  }
  return word ? { chapter: word.chapter ?? 0, isFinished: false, time: word.timeStamp } : null
}
