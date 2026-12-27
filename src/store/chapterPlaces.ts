import { readStoredValue } from './readStoredValue'
import { idDictionaryMap } from '@/resources/dictionary'
import type { ChapterProgress } from '@/typings'

const STORAGE_KEY = 'chapterPlaces'
/** The oldest ones go first. One takes about 2 KB. */
const MAX_PLACES = 50

type ChapterPlace = { progress: ChapterProgress; leftAt: number }
type ChapterPlaces = Record<string, ChapterPlace | undefined>
type Chapter = { dictId: string; chapter: number }

const toKey = ({ dictId, chapter }: Chapter) => `${dictId}/${chapter}`

// Always read from the storage, because another tab can have saved a place.
const readPlaces = () => readStoredValue<ChapterPlaces | null>(STORAGE_KEY, null) ?? {}

function writePlaces(places: ChapterPlaces) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(places))
  } catch {
    // The storage is blocked or full. What is in it matters more than these places.
  }
}

/**
 * Keeps the place in the chapter that was typed last, when the progress in `next` is about to take its place in
 * `chapterProgress`. Older versions only know that one.
 */
export function keepChapterPlace(next: Chapter | null) {
  const left = readStoredValue<ChapterProgress | null>('chapterProgress', null)
  if (!left || !(left.dictId in idDictionaryMap) || !(left.index > 0)) return
  if (next && toKey(next) === toKey(left)) return

  const places = { ...readPlaces(), [toKey(left)]: { progress: left, leftAt: Date.now() } }
  const latest = Object.entries(places)
    .sort(([, a], [, b]) => (b?.leftAt ?? 0) - (a?.leftAt ?? 0))
    .slice(0, MAX_PLACES)
  writePlaces(Object.fromEntries(latest))
}

let isChecked = false

/**
 * An older version does not know these places, and can have finished a chapter since. Until that is known, no place is
 * used: `checkChapterPlaces` looks for a later record of the chapter.
 */
export async function checkChapterPlaces(getFinishedAt: (chapters: Chapter[]) => Promise<(Chapter & { finishedAt: number })[]>) {
  try {
    const chapters = Object.values(readPlaces()).flatMap((place) => (place ? [place.progress] : []))
    const finished = chapters.length > 0 ? await getFinishedAt(chapters) : []
    const places = readPlaces()
    const outdated = finished.filter((chapter) => chapter.finishedAt > (places[toKey(chapter)]?.leftAt ?? Infinity))
    if (outdated.length === 0) return
    outdated.forEach((chapter) => delete places[toKey(chapter)])
    writePlaces(places)
  } finally {
    isChecked = true
  }
}

/** Whether there is a place in the chapter that has to be checked before it is used. */
export const hasUncheckedPlace = (chapter: Chapter) => !isChecked && toKey(chapter) in readPlaces()

/** The place in an unfinished chapter that the user has left. */
export function readChapterPlace(chapter: Chapter): ChapterProgress | undefined {
  if (!isChecked) return undefined
  const progress = readPlaces()[toKey(chapter)]?.progress
  return progress && Array.isArray(progress.order) && toKey(progress) === toKey(chapter) ? progress : undefined
}

/** The chapter is finished, or starts over. */
export function removeChapterPlace(chapter: Chapter, isFinished = false) {
  // The chapter is only on show at its start because the place was not used yet.
  if (!isChecked && !isFinished) return
  const places = readPlaces()
  if (!(toKey(chapter) in places)) return
  delete places[toKey(chapter)]
  writePlaces(places)
}

/** Returns a function that puts back the places that were removed or replaced by older ones since. */
export function rememberChapterPlaces(): () => void {
  const old = readPlaces()
  return () => {
    const places = readPlaces()
    const lost = Object.entries(old).filter(([key, place]) => place && place.leftAt > (places[key]?.leftAt ?? -1))
    if (lost.length > 0) writePlaces({ ...places, ...Object.fromEntries(lost) })
  }
}
