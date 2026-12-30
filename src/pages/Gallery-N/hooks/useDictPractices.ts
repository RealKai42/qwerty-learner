import type { RecordedPlace } from './useDictPlace'
import { getRecordedPlace, resolvePlace } from './useDictPlace'
import { isDeletedDict } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import type { DictPlace } from '@/store/dictPlaceAtom'
import { currentPlaceAtom, savedPlaceAtom, savedPlaceIdsAtom } from '@/store/dictPlaceAtom'
import { db } from '@/utils/db'
import { nextTask } from '@/utils/nextTask'
import { useAtomValue } from 'jotai'
import { useEffect, useMemo, useState } from 'react'

export type DictPractice = {
  place: DictPlace
  /** The last chapter is finished, so there is nothing to go on with. */
  isAtEnd: boolean
  practicedChapterCount: number
  isFinished: boolean
}

type Records = { recordedPlaces: Map<string, RecordedPlace>; chapterCounts: Map<string, number> }

/** The dictionaries that the user has practiced, the latest first, or `undefined` until the records are read. */
export function useDictPractices(): Map<string, DictPractice> | undefined {
  const current = useAtomValue(currentPlaceAtom)
  const getSavedPlace = useAtomValue(savedPlaceAtom)
  const savedIds = useAtomValue(savedPlaceIdsAtom)
  const [records, setRecords] = useState<Records>()

  useEffect(() => {
    let isStale = false
    readRecords()
      // Without its records, the gallery still shows every dictionary.
      .catch(() => ({ recordedPlaces: new Map<string, RecordedPlace>(), chapterCounts: new Map<string, number>() }))
      .then(async (result) => {
        // The search is on show before, and takes letters.
        await nextTask()
        if (!isStale) setRecords(result)
      })
    return () => {
      isStale = true
    }
  }, [])

  return useMemo(() => {
    if (!records) return undefined
    const { recordedPlaces, chapterCounts } = records
    const ids = new Set([...(current ? [current.dictId] : []), ...savedIds, ...Array.from(recordedPlaces.keys())])

    const practices = Array.from(ids).flatMap((id) => {
      const dictionary = idDictionaryMap[id]
      if (!dictionary || isDeletedDict(id)) return []
      const isCurrent = current?.dictId === id
      const saved = getSavedPlace(id)
      const recorded = recordedPlaces.get(id) ?? null
      const resolved = resolvePlace(dictionary, { current: isCurrent ? current : undefined, saved, recorded })
      // A dictionary that was only opened has a place, but no practice.
      if (!resolved || (!recorded && !resolved.place.progress)) return []
      const practicedChapterCount = chapterCounts.get(id) ?? 0
      const time = isCurrent ? Infinity : Math.max(saved?.leftAt ?? 0, recorded?.time ?? 0)
      return [{ id, time, practice: { ...resolved, practicedChapterCount, isFinished: practicedChapterCount >= dictionary.chapterCount } }]
    })
    return new Map(practices.sort((a, b) => b.time - a.time).map(({ id, practice }) => [id, practice]))
  }, [current, getSavedPlace, records, savedIds])
}

/**
 * Goes from the first record of one dictionary to the first one of the next. Reading the unique keys would go through the
 * whole index, which takes longer with every word that was ever practiced.
 */
async function readPracticedDictIds(): Promise<string[]> {
  const ids: string[] = []
  let [next] = (await db.wordRecords.orderBy('dict').limit(1).keys()) as string[]
  while (next !== undefined) {
    ids.push(next)
    ;[next] = (await db.wordRecords.where('dict').above(next).limit(1).keys()) as string[]
  }
  return ids
}

/** Reads the keys of the indexes, not the records, because there can be many thousands of them. */
async function readRecords(): Promise<Records> {
  const [dictIds, chapterKeys] = await Promise.all([readPracticedDictIds(), db.chapterRecords.orderBy('[dict+chapter]').uniqueKeys()])

  const chapterCounts = new Map<string, number>()
  ;(chapterKeys as unknown as [string, number][]).forEach(([dict, chapter]) => {
    // A dictionary can lose chapters in an update.
    if (chapter >= 0 && chapter < (idDictionaryMap[dict]?.chapterCount ?? 0)) chapterCounts.set(dict, (chapterCounts.get(dict) ?? 0) + 1)
  })

  const ids = new Set([...dictIds, ...Array.from(chapterCounts.keys())].filter((id) => id in idDictionaryMap))
  const places = await Promise.all(Array.from(ids).map(async (id) => [id, await getRecordedPlace(id)] as const))
  return { recordedPlaces: new Map(places.flatMap(([id, place]) => (place ? [[id, place] as const] : []))), chapterCounts }
}
