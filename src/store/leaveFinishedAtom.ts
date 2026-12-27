import { keepChapterPlace } from './chapterPlaces'
import { currentPlaceAtom, finishedChapterAtom } from './dictPlaceAtom'
import type { PracticeListId } from './wordBookAtom'
import { isPracticeListId } from './wordBookAtom'
import { idDictionaryMap } from '@/resources/dictionary'
import {
  chapterProgressAtom,
  currentChapterAtom,
  currentDictIdAtom,
  currentDictInfoAtom,
  reviewModeInfoAtom,
  wordDictationConfigAtom,
} from '@/store'
import { atom } from 'jotai'

/** What was finished before the chapter on show, for a message there. */
export type MovedOn = {
  /** The chapter on show. */
  dictId: string
  chapter: number
  from:
    | { kind: 'chapter'; chapter: number }
    /** The last chapter of the dictionary, which is on show again. */
    | { kind: 'dictionary' }
    | { kind: 'review'; id: PracticeListId | 'mistakes' }
}

export const movedOnAtom = atom<MovedOn | null>(null)

/** The place in the dictionary for its sentences: right after a finished chapter still that one, whose words are fresh. */
export const typedPlaceAtom = atom((get) => {
  const place = get(currentPlaceAtom)
  const finished = get(finishedChapterAtom)
  const movedOn = get(movedOnAtom)
  if (!place) return undefined
  if (finished?.dictId === place.dictId) return finished
  return movedOn?.dictId === place.dictId && movedOn.from.kind === 'chapter'
    ? { dictId: place.dictId, chapter: movedOn.from.chapter }
    : place
})

/** Whether the practice stands at the end of something. */
export const isAtFinishedAtom = atom((get) => {
  const { isReviewMode, reviewRecord } = get(reviewModeInfoAtom)
  if (isReviewMode) return !!reviewRecord?.isFinished
  const finished = get(finishedChapterAtom)
  return finished !== null && finished.dictId === get(currentDictIdAtom) && finished.chapter === get(currentChapterAtom)
})

/**
 * Goes on after a finished chapter whose results are gone, with the next one. After a review or the last words of a list,
 * it goes back to the dictionary.
 */
export const leaveFinishedAtom = atom(null, (get, set) => {
  if (!get(isAtFinishedAtom)) return
  const { isReviewMode } = get(reviewModeInfoAtom)
  const dictId = get(currentDictIdAtom)
  const chapter = get(currentChapterAtom)
  const listId = isReviewMode ? 'mistakes' : isPracticeListId(dictId) ? dictId : undefined

  // The dictionaries of the user can come later than the page, and then nobody knows how many chapters this one has.
  if (!listId && !(dictId in idDictionaryMap)) return

  const open = (next: { dictId: string; chapter: number }, from: MovedOn['from']) => {
    set(currentDictIdAtom, next.dictId)
    set(currentChapterAtom, next.chapter)
    set(finishedChapterAtom, null)
    set(movedOnAtom, { ...next, from })
    // From the results, dictation is for one chapter only.
    set(wordDictationConfigAtom, (old) => (old.isOpen && old.openBy === 'auto' ? { ...old, isOpen: false } : old))
  }

  if (!isReviewMode && chapter < get(currentDictInfoAtom).chapterCount - 1) {
    open({ dictId, chapter: chapter + 1 }, { kind: 'chapter', chapter })
    return
  }
  if (!listId) {
    // There is no other chapter. It says so each time, until the user types again.
    set(movedOnAtom, { dictId, chapter, from: { kind: 'dictionary' } })
    return
  }
  // Older versions did not always know the dictionary from before.
  const place = get(currentPlaceAtom)
  if (!place) return
  set(reviewModeInfoAtom, (old) => (old.isReviewMode ? { ...old, isReviewMode: false, returnTo: undefined } : old))
  open(place, { kind: 'review', id: listId })
  if (!place.progress) return
  keepChapterPlace(place.progress)
  set(chapterProgressAtom, place.progress)
})
