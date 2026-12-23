import { getDictionaryName } from '@/i18n/dictionary'
import { chapterProgressAtom, currentChapterAtom, currentDictIdAtom, currentDictInfoAtom, reviewModeInfoAtom } from '@/store'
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
  const [currentChapter, setCurrentChapter] = useAtom(currentChapterAtom)
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const [progress, setProgress] = useAtom(chapterProgressAtom)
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
      // The chapter is -1 while the mistakes of a dictionary are reviewed.
      const chapter = Math.max(currentChapter, 0)
      const place = {
        dictId: currentDictId,
        chapter,
        progress,
        name: `${getDictionaryName(currentDictInfo)} ${getChapterName(currentDictInfo, chapter)}`,
      }
      setPractice((old) => ({ words, previous: isPracticing ? old.previous : place }))
      open(WORD_BOOK_ID, 0, null)
    },
    [currentChapter, currentDictId, currentDictInfo, isPracticing, open, progress, setPractice],
  )

  const goBack = useCallback(() => {
    if (previous) open(previous.dictId, previous.chapter, previous.progress)
  }, [open, previous])

  return { start, previous, goBack }
}
