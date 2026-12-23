import { currentChapterAtom, currentDictIdAtom, currentDictInfoAtom, reviewModeInfoAtom } from '@/store'
import { WORD_BOOK_ID, wordBookPracticeAtom } from '@/store/wordBookAtom'
import { getChapterName } from '@/utils'
import type { IWordBookEntry } from '@/utils/db/record'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

export function useWordBookPractice() {
  const [practice, setPractice] = useAtom(wordBookPracticeAtom)
  const [currentDictId, setCurrentDictId] = useAtom(currentDictIdAtom)
  const [currentChapter, setCurrentChapter] = useAtom(currentChapterAtom)
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const setReviewModeInfo = useSetAtom(reviewModeInfoAtom)
  const navigate = useNavigate()

  const isPracticing = currentDictId === WORD_BOOK_ID
  const previous = isPracticing ? practice.previous : undefined

  const open = useCallback(
    (dictId: string, chapter: number) => {
      setReviewModeInfo((old) => ({ ...old, isReviewMode: false }))
      setCurrentDictId(dictId)
      setCurrentChapter(chapter)
      navigate('/')
    },
    [navigate, setCurrentChapter, setCurrentDictId, setReviewModeInfo],
  )

  const start = useCallback(
    (words: IWordBookEntry[]) => {
      // The chapter is -1 while the mistakes of a dictionary are reviewed.
      const chapter = Math.max(currentChapter, 0)
      const place = { dictId: currentDictId, chapter, name: `${currentDictInfo.name} ${getChapterName(currentDictInfo, chapter)}` }
      setPractice((old) => ({ words, previous: isPracticing ? old.previous : place }))
      open(WORD_BOOK_ID, 0)
    },
    [currentChapter, currentDictId, currentDictInfo, isPracticing, open, setPractice],
  )

  const goBack = useCallback(() => {
    if (previous) open(previous.dictId, previous.chapter)
  }, [open, previous])

  return { start, previous, goBack }
}
