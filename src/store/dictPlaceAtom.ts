import atomWithSafeStorage from './atomWithSafeStorage'
import { keepChapterPlace } from './chapterPlaces'
import { readStoredValue } from './readStoredValue'
import { isPracticeListId, wordBookPracticeAtom } from './wordBookAtom'
import { idDictionaryMap } from '@/resources/dictionary'
import { chapterProgressAtom, currentChapterAtom, currentDictIdAtom, reviewModeInfoAtom } from '@/store'
import type { ChapterProgress } from '@/typings'
import { getUTCUnixTimestamp } from '@/utils'
import { safeStorage } from '@/utils/safeStorage'
import { atom } from 'jotai'

/** Where the user is in a dictionary. */
export type DictPlace = {
  chapter: number
  /** The word that the user stopped at, or `null` at the start of a chapter. */
  progress: ChapterProgress | null
}

export type SavedPlace = DictPlace & {
  /** When the user left the dictionary, in seconds like the time of the practice records. */
  leftAt: number
}

export type SavedPlaces = Record<string, SavedPlace | undefined>

const STORAGE_KEY = 'dictPlaces'

/** Adds the places that another tab has saved. The latest place in each dictionary wins. */
function withStoredPlaces(places: SavedPlaces): SavedPlaces {
  const merged = { ...places }
  Object.entries(readStoredValue<SavedPlaces | null>(STORAGE_KEY, null) ?? {}).forEach(([dictId, stored]) => {
    const own = places[dictId]
    if (stored && (!own || stored.leftAt >= own.leftAt)) merged[dictId] = stored
  })
  return merged
}

/**
 * The places in the dictionaries that the user has left. The place in the current one stays in `currentDict`,
 * `currentChapter` and `chapterProgress`, which older versions read too. Its entry here is out of date.
 */
const savedPlacesAtom = atom<SavedPlaces>(withStoredPlaces({}))
savedPlacesAtom.onMount = (setPlaces) => {
  const update = () => setPlaces(withStoredPlaces)
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) update()
  }
  update()
  window.addEventListener('storage', onStorage)
  return () => window.removeEventListener('storage', onStorage)
}

type Chapter = { dictId: string; chapter: number }

const FINISHED_KEY = 'finishedChapter'

/**
 * The chapter that was typed to its end last, as long as nothing was typed after it. The results are only on show until
 * the page is closed, and then the practice goes on with the next chapter.
 */
export const finishedChapterAtom = atomWithSafeStorage<Chapter | null>(FINISHED_KEY, readFinishedChapter())

function readFinishedChapter(): Chapter | null {
  const finished = readStoredValue<Chapter | null>(FINISHED_KEY, null)
  const progress = readStoredValue<ChapterProgress | null>('chapterProgress', null)
  // An older version does not know it, and the user is in the middle of the same chapter again.
  const isTypedAgain =
    !!finished && !!progress && progress.index > 0 && progress.dictId === finished.dictId && progress.chapter === finished.chapter
  return isTypedAgain ? null : finished
}

/**
 * The dictionary that the user practices, and the place in it. A review and the practice of a word list only
 * interrupt it: they give the place from before them. After a finished chapter, it is the start of the next one.
 */
export const currentPlaceAtom = atom<(DictPlace & { dictId: string }) | undefined>((get) => {
  const { isReviewMode, returnTo } = get(reviewModeInfoAtom)
  const { dictId, chapter } = (isReviewMode ? returnTo : undefined) ?? { dictId: get(currentDictIdAtom), chapter: get(currentChapterAtom) }

  if (dictId in idDictionaryMap) {
    // The chapter is -1 during a review.
    if (chapter < 0) return undefined
    const progress = get(chapterProgressAtom)
    const finished = get(finishedChapterAtom)
    const isFinished = finished?.dictId === dictId && finished.chapter === chapter
    const isLast = chapter >= idDictionaryMap[dictId].chapterCount - 1
    return isFinished && !isLast ? toPlace(dictId, chapter + 1, null) : toPlace(dictId, chapter, progress)
  }

  // A dictionary that was removed has no place, and the last list has nothing to do with it.
  if (!isPracticeListId(dictId)) return undefined

  const { previous } = get(wordBookPracticeAtom)
  return previous && previous.dictId in idDictionaryMap ? toPlace(previous.dictId, previous.chapter, previous.progress) : undefined
})

/** The progress can belong to another dictionary, where the user typed last. */
function toPlace(dictId: string, chapter: number, progress: ChapterProgress | null) {
  return { dictId, chapter, progress: progress?.dictId === dictId ? progress : null }
}

/** The dictionaries with a saved place. */
export const savedPlaceIdsAtom = atom((get) => {
  const progress = get(chapterProgressAtom)
  return [...Object.keys(get(savedPlacesAtom)), ...(progress ? [progress.dictId] : [])]
})

/** The saved place in a dictionary that is not the current one. */
export const savedPlaceAtom = atom((get) => {
  // Read outside of the function, so that the atom follows the places of other tabs.
  const places = get(savedPlacesAtom)
  return (dictId: string): (DictPlace & { leftAt?: number }) | undefined => {
    const saved = places[dictId]
    if (saved) return saved
    // Versions without saved places keep the last stop also after a switch to another dictionary.
    const progress = get(chapterProgressAtom)
    return progress?.dictId === dictId ? { chapter: progress.chapter, progress } : undefined
  }
})

/** The saved places, and a way to change some of them. */
export const allPlacesAtom = atom(
  (get) => withStoredPlaces(get(savedPlacesAtom)),
  (get, set, update: (places: SavedPlaces) => SavedPlaces) => {
    // Another tab may have saved a place since this page was opened.
    const places = update(withStoredPlaces(get(savedPlacesAtom)))
    set(savedPlacesAtom, places)
    safeStorage.setItem(STORAGE_KEY, JSON.stringify(places))
  },
)

/** Remember the place in the dictionary that the user leaves. */
export const saveCurrentPlaceAtom = atom(null, (get, set) => {
  const left = get(currentPlaceAtom)
  if (!left) return
  set(allPlacesAtom, (places) => ({
    ...places,
    [left.dictId]: { chapter: left.chapter, progress: left.progress, leftAt: getUTCUnixTimestamp() },
  }))
})

/** Go to a chapter, and remember the place in the dictionary that the user leaves. */
export const openChapterAtom = atom(null, (get, set, { dictId, chapter, progress }: DictPlace & { dictId: string }) => {
  if (get(currentPlaceAtom)?.dictId !== dictId) set(saveCurrentPlaceAtom)

  set(reviewModeInfoAtom, (old) => ({ ...old, isReviewMode: false }))
  set(currentDictIdAtom, dictId)
  set(currentChapterAtom, chapter)
  set(finishedChapterAtom, null)
  if (!progress) return
  keepChapterPlace(progress)
  set(chapterProgressAtom, progress)
})
