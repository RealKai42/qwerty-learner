import type { TypingDispatch } from '../store'
import { TypingStateActionType } from '../store'
import { usePracticeWholeChapter } from './useIsSkippingKnown'
import { UNDO_DURATION } from './useMarkedWord'
import { currentChapterAtom, currentDictInfoAtom } from '@/store'
import { isAutoReviewAtom } from '@/store/autoReviewAtom'
import { getChapterName } from '@/utils'
import { atom, useAtom, useAtomValue } from 'jotai'
import { useEffect, useLayoutEffect } from 'react'
import { useTranslation } from 'react-i18next'

/** React stops after 50 changes in a row. Someone who knows this many chapters may as well choose where to go on. */
const MAX_SKIPPED = 20

/** The chapters that were left out right before the one on show. */
const skippedChaptersAtom = atom<{ dictId: string; chapters: number[] } | null>(null)

/** Goes on over a chapter whose words are all known, when the user comes to it from the one before. Returns whether it does so now. */
export function useSkipKnownChapters(isAtKnownChapter: boolean, dispatch: TypingDispatch): boolean {
  const isAutoReview = useAtomValue(isAutoReviewAtom)
  const { id: dictId, chapterCount } = useAtomValue(currentDictInfoAtom)
  const [chapter, setChapter] = useAtom(currentChapterAtom)
  const [skipped, setSkipped] = useAtom(skippedChaptersAtom)
  // The chapters before this one, when they follow each other.
  const before = skipped?.dictId === dictId && skipped.chapters[skipped.chapters.length - 1] === chapter - 1 ? skipped.chapters : []
  const isSkipping = isAutoReview && isAtKnownChapter && chapter < chapterCount - 1 && before.length < MAX_SKIPPED

  // Before the page is painted, so that the chapter is never on show.
  useLayoutEffect(() => {
    if (!isSkipping) return
    setSkipped({ dictId, chapters: [...before, chapter] })
    setChapter(chapter + 1)
    dispatch({ type: TypingStateActionType.NEXT_CHAPTER })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSkipping, chapter])

  useEffect(() => {
    if (!skipped) return
    const timer = window.setTimeout(() => setSkipped(null), UNDO_DURATION)
    return () => window.clearTimeout(timer)
  }, [skipped, setSkipped])

  return isSkipping
}

/** Says which chapters were left out, and leads back to the last of them. */
export function useSkippedChapters(): { text: string; goBack: () => void } | undefined {
  const { t } = useTranslation()
  const [skipped, setSkipped] = useAtom(skippedChaptersAtom)
  const dictionary = useAtomValue(currentDictInfoAtom)
  const [currentChapter, setChapter] = useAtom(currentChapterAtom)
  const practiceWholeChapter = usePracticeWholeChapter()
  const last = skipped?.chapters[skipped.chapters.length - 1]
  if (!skipped || last === undefined || skipped.dictId !== dictionary.id || currentChapter !== last + 1) return undefined

  const { chapters } = skipped
  return {
    text:
      chapters.length > 1
        ? t('autoReview.skippedChapters', { total: chapters.length })
        : t('autoReview.skippedChapter', { name: getChapterName(dictionary, last) }),
    goBack: () => {
      setSkipped(null)
      practiceWholeChapter(last)
      setChapter(last)
    },
  }
}
