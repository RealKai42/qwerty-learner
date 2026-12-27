import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { chapterProgressAtom, currentChapterAtom, currentDictIdAtom, reviewModeInfoAtom } from '@/store'
import { keepChapterPlace } from '@/store/chapterPlaces'
import { currentPlaceAtom, saveCurrentPlaceAtom } from '@/store/dictPlaceAtom'
import type { PracticeListId, PracticeWord } from '@/store/wordBookAtom'
import { isPracticeListId, wordBookPracticeAtom } from '@/store/wordBookAtom'
import type { ChapterProgress } from '@/typings'
import { getChapterName } from '@/utils'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

/** Practices the words of the word book or the error book, and goes back to the dictionary from before. */
export function useListPractice() {
  const [practice, setPractice] = useAtom(wordBookPracticeAtom)
  const [currentDictId, setCurrentDictId] = useAtom(currentDictIdAtom)
  const setCurrentChapter = useSetAtom(currentChapterAtom)
  const currentPlace = useAtomValue(currentPlaceAtom)
  const saveCurrentPlace = useSetAtom(saveCurrentPlaceAtom)
  const setProgress = useSetAtom(chapterProgressAtom)
  const setReviewModeInfo = useSetAtom(reviewModeInfoAtom)
  const navigate = useNavigate()

  // A dictionary that the site does not have any more is no way back.
  const previous = isPracticeListId(currentDictId) && (practice.previous?.dictId ?? '') in idDictionaryMap ? practice.previous : undefined

  const open = useCallback(
    (dictId: string, chapter: number, progress: ChapterProgress | null) => {
      setReviewModeInfo((old) => ({ ...old, isReviewMode: false }))
      setCurrentDictId(dictId)
      setCurrentChapter(chapter)
      keepChapterPlace(progress)
      // Without this, a new practice would continue at the position of the last one.
      setProgress(progress)
      navigate('/')
    },
    [navigate, setCurrentChapter, setCurrentDictId, setProgress, setReviewModeInfo],
  )

  const start = useCallback(
    (listId: PracticeListId, words: PracticeWord[]) => {
      const dict = currentPlace && idDictionaryMap[currentPlace.dictId]
      // From one list to the other, the way back still leads to the dictionary.
      const previous = dict && { ...currentPlace, name: `${getDictionaryName(dict)} ${getChapterName(dict, currentPlace.chapter)}` }
      // An older version does not know every list, and then has no other way back.
      saveCurrentPlace()
      setPractice({ words, previous })
      open(listId, 0, null)
    },
    [currentPlace, open, saveCurrentPlace, setPractice],
  )

  // On a page, the progress is read from the storage after the first render.
  const progress = useAtomValue(chapterProgressAtom)
  const currentChapter = useAtomValue(currentChapterAtom)
  /** Whether the user is in the middle of the words of this list. */
  const isUnfinished = useCallback(
    (listId: PracticeListId) => currentDictId === listId && (currentChapter > 0 || (progress?.dictId === listId && progress.index > 0)),
    [currentChapter, currentDictId, progress],
  )
  const goOn = useCallback(() => navigate('/'), [navigate])

  const goBack = useCallback(() => {
    if (previous) open(previous.dictId, previous.chapter, previous.progress)
  }, [open, previous])

  return { start, isUnfinished, goOn, previous, goBack }
}
