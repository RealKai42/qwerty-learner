import type { DictPlace } from '@/store/dictPlaceAtom'
import { currentPlaceAtom, savedPlaceAtom } from '@/store/dictPlaceAtom'
import type { Dictionary } from '@/typings'
import { db } from '@/utils/db'
import { useAtomValue } from 'jotai'
import { useEffect, useState } from 'react'

export type RecordedPlace = { chapter: number; isFinished: boolean; time: number }

type ResolvedPlace = {
  place: DictPlace
  /** The last chapter is finished, so there is nothing to go on with. */
  isAtEnd: boolean
}

/**
 * Where the user goes on in a dictionary, or `undefined` when they have not practiced it.
 * `isLoading` is true until the practice records are read.
 */
export function useDictPlace(dictionary: Dictionary): { place?: DictPlace; isAtEnd: boolean; isPracticed: boolean; isLoading: boolean } {
  const { id } = dictionary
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

  const currentPlace = current?.dictId === id ? current : undefined
  if (currentPlace?.progress) return { place: currentPlace, isAtEnd: false, isPracticed: true, isLoading: false }
  if (recorded === undefined) return { isAtEnd: false, isPracticed: false, isLoading: true }

  const resolved = resolvePlace(dictionary, { current: currentPlace, saved, recorded })
  return { place: resolved?.place, isAtEnd: !!resolved?.isAtEnd, isPracticed: !!(recorded || resolved?.place.progress), isLoading: false }
}

/**
 * The records tell whether the chapter is finished, and know more than the saved place after an import, and for a
 * dictionary from before the places were saved.
 */
export function resolvePlace(
  { chapterCount }: Dictionary,
  { current, saved, recorded }: { current?: DictPlace; saved?: DictPlace & { leftAt?: number }; recorded: RecordedPlace | null },
): ResolvedPlace | undefined {
  const isRecordNewer = !current && recorded && (!saved || (saved.leftAt !== undefined && recorded.time > saved.leftAt))
  const place = current ?? (isRecordNewer ? { chapter: recorded.chapter, progress: null } : saved)
  if (!place) return undefined

  const isFinished = !place.progress && !!recorded?.isFinished && recorded.chapter === place.chapter
  // The last chapter has no next one, and a dictionary can lose chapters in an update.
  const chapter = Math.min(isFinished ? place.chapter + 1 : place.chapter, chapterCount - 1)
  return { place: { ...place, chapter }, isAtEnd: isFinished && place.chapter >= chapterCount - 1 }
}

/** Where the next volume opens: where the user left it, or its first chapter when it is new or finished as well. */
export function getStartOfNextVolume(practice?: { place?: DictPlace; isAtEnd: boolean }): DictPlace {
  return practice?.place && !practice.isAtEnd ? practice.place : { chapter: 0, progress: null }
}

/** The chapter of the latest practice, and whether that practice came to its end. */
export async function getRecordedPlace(dict: string): Promise<RecordedPlace | null> {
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
