import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { chapterProgressAtom, currentChapterAtom, currentDictIdAtom, reviewModeInfoAtom } from '@/store'
import { currentPlaceAtom } from '@/store/dictPlaceAtom'
import { WORD_BOOK_ID, wordBookPracticeAtom } from '@/store/wordBookAtom'
import type { ChapterProgress } from '@/typings'
import { getChapterName } from '@/utils'
import type { IWordBookEntry } from '@/utils/db/record'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

export function useWordBookPractice() {
  const [practice, setPractice] = useAtom(wordBookPracticeAtom)
  const [currentDictId, setCurrentDictId] = useAtom(currentDictIdAtom)
  const setCurrentChapter = useSetAtom(currentChapterAtom)
  const currentPlace = useAtomValue(currentPlaceAtom)
  const setProgress = useSetAtom(chapterProgressAtom)
  const setReviewModeInfo = useSetAtom(reviewModeInfoAtom)
  const navigate = useNavigate()

  const isPracticing = currentDictId === WORD_BOOK_ID
  const previous = isPracticing ? practice.previous : undefined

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
    (words: IWordBookEntry[]) => {
      const dict = currentPlace && idDictionaryMap[currentPlace.dictId]
      const previous = dict && { ...currentPlace, name: `${getDictionaryName(dict)} ${getChapterName(dict, currentPlace.chapter)}` }
      setPractice({ words, previous })
      open(WORD_BOOK_ID, 0, null)
    },
    [currentPlace, open, setPractice],
  )

  const goBack = useCallback(() => {
    if (previous) open(previous.dictId, previous.chapter, previous.progress)
  }, [open, previous])

  return { start, previous, goBack }
}
