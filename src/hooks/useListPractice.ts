import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { chapterProgressAtom, currentChapterAtom, currentDictIdAtom, currentDictInfoAtom, reviewModeInfoAtom } from '@/store'
import type { PracticeListId, PracticeWord } from '@/store/wordBookAtom'
import { isPracticeListId, wordBookPracticeAtom } from '@/store/wordBookAtom'
import type { ChapterProgress } from '@/typings'
import { getChapterName } from '@/utils'
import { useAtom, useAtomValue } from 'jotai'
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

/** Practices the words of the word book or the error book, and goes back to the dictionary from before. */
export function useListPractice() {
  const [practice, setPractice] = useAtom(wordBookPracticeAtom)
  const [currentDictId, setCurrentDictId] = useAtom(currentDictIdAtom)
  const [currentChapter, setCurrentChapter] = useAtom(currentChapterAtom)
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const [progress, setProgress] = useAtom(chapterProgressAtom)
  const [{ isReviewMode, returnTo }, setReviewModeInfo] = useAtom(reviewModeInfoAtom)
  const navigate = useNavigate()

  const previous = isPracticeListId(currentDictId) ? practice.previous : undefined

  const open = useCallback(
    (dictId: string, chapter: number, progress: ChapterProgress | null) => {
      setReviewModeInfo((old) => ({ ...old, isReviewMode: false }))
      setCurrentDictId(dictId)
      setCurrentChapter(chapter)
      // Without this, a new practice would continue at the position of the last one.
      setProgress(progress)
      navigate('/')
    },
    [navigate, setCurrentChapter, setCurrentDictId, setProgress, setReviewModeInfo],
  )

  const start = useCallback(
    (listId: PracticeListId, words: PracticeWord[]) => {
      // A review has no chapter of its own. It knows the place from before it.
      const { dictId, chapter } = isReviewMode && returnTo ? returnTo : { dictId: currentDictId, chapter: Math.max(currentChapter, 0) }
      const dictInfo = idDictionaryMap[dictId] ?? currentDictInfo
      const place = { dictId, chapter, progress, name: `${getDictionaryName(dictInfo)} ${getChapterName(dictInfo, chapter)}` }
      // From one list to the other, the way back still leads to the dictionary.
      setPractice((old) => ({ words, previous: isPracticeListId(dictId) ? old.previous : place }))
      open(listId, 0, null)
    },
    [currentChapter, currentDictId, currentDictInfo, isReviewMode, open, progress, returnTo, setPractice],
  )

  const goBack = useCallback(() => {
    if (previous) open(previous.dictId, previous.chapter, previous.progress)
  }, [open, previous])

  return { start, previous, goBack }
}
