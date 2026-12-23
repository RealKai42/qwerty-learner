import { readStoredValue } from './readStoredValue'
import { wordBookPracticeAtom } from './wordBookAtom'
import { idDictionaryMap } from '@/resources/dictionary'
import { chapterProgressAtom, currentChapterAtom, currentDictIdAtom, reviewModeInfoAtom } from '@/store'
import type { ChapterProgress } from '@/typings'
import { getUTCUnixTimestamp } from '@/utils'
import { atom } from 'jotai'

/** Where the user is in a dictionary. */
export type DictPlace = {
  chapter: number
  /** The word that the user stopped at, or `null` at the start of a chapter. */
  progress: ChapterProgress | null
}

type SavedPlace = DictPlace & {
  /** When the user left the dictionary, in seconds like the time of the practice records. */
  leftAt: number
}

type SavedPlaces = Record<string, SavedPlace | undefined>

const STORAGE_KEY = 'dictPlaces'

const readSavedPlaces = (defaultValue: SavedPlaces) => readStoredValue<SavedPlaces | null>(STORAGE_KEY, defaultValue) ?? defaultValue

/**
 * The places in the dictionaries that the user has left. The place in the current one stays in `currentDict`,
 * `currentChapter` and `chapterProgress`, which older versions read too. Its entry here is out of date.
 */
const savedPlacesAtom = atom<SavedPlaces>(readSavedPlaces({}))

/**
 * The dictionary that the user practices, and the place in it. A review and the practice of a word list only
 * interrupt it: they give the place from before them.
 */
export const currentPlaceAtom = atom<(DictPlace & { dictId: string }) | undefined>((get) => {
  const { isReviewMode, returnTo } = get(reviewModeInfoAtom)
  const { dictId, chapter } = (isReviewMode ? returnTo : undefined) ?? { dictId: get(currentDictIdAtom), chapter: get(currentChapterAtom) }

  // The chapter is -1 during a review.
  if (dictId in idDictionaryMap) return chapter < 0 ? undefined : toPlace(dictId, chapter, get(chapterProgressAtom))

  const { previous } = get(wordBookPracticeAtom)
  return previous && previous.dictId in idDictionaryMap ? toPlace(previous.dictId, previous.chapter, previous.progress) : undefined
})

/** The progress can belong to another dictionary, where the user typed last. */
function toPlace(dictId: string, chapter: number, progress: ChapterProgress | null) {
  return { dictId, chapter, progress: progress?.dictId === dictId ? progress : null }
}

/** The saved place in a dictionary that is not the current one. */
export const savedPlaceAtom = atom((get) => (dictId: string): (DictPlace & { leftAt?: number }) | undefined => {
  const saved = get(savedPlacesAtom)[dictId]
  if (saved) return saved
  // Versions without saved places keep the last stop also after a switch to another dictionary.
  const progress = get(chapterProgressAtom)
  return progress?.dictId === dictId ? { chapter: progress.chapter, progress } : undefined
})

/** Go to a chapter, and remember the place in the dictionary that the user leaves. */
export const openChapterAtom = atom(null, (get, set, { dictId, chapter, progress }: DictPlace & { dictId: string }) => {
  const left = get(currentPlaceAtom)
  if (left && left.dictId !== dictId) {
    // Another tab may have saved a place since this page was opened.
    const places: SavedPlaces = {
      ...readSavedPlaces(get(savedPlacesAtom)),
      [left.dictId]: { chapter: left.chapter, progress: left.progress, leftAt: getUTCUnixTimestamp() },
    }
    set(savedPlacesAtom, places)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(places))
    } catch {
      // The storage is blocked or full. The places still last until the page is closed.
    }
  }

  set(reviewModeInfoAtom, (old) => ({ ...old, isReviewMode: false }))
  set(currentDictIdAtom, dictId)
  set(currentChapterAtom, chapter)
  if (progress) set(chapterProgressAtom, progress)
})
