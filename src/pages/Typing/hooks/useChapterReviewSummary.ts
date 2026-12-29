import { useLeftReviewCount } from '../components/DailyReview/useDailyReview'
import type { ChapterReview } from '../store/type'
import { currentDictInfoAtom } from '@/store'
import type { WordWithIndex } from '@/typings'
import { isRecalled } from '@/utils/chapterReview'
import { useAtomValue } from 'jotai'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

/** What to say about the words from earlier below the results of the chapter, and the ones that were not remembered. */
export function useChapterReviewSummary(
  review: ChapterReview | undefined,
  isSaving: boolean,
  listedWords: readonly { word: WordWithIndex }[],
) {
  const { t } = useTranslation()
  const { language } = useAtomValue(currentDictInfoAtom)
  const leftCount = useLeftReviewCount(review !== undefined && !isSaving)

  const summary = useMemo(() => {
    // Skipped words were not reviewed.
    const typed = review?.userInputLogs.filter(({ isFinished }) => isFinished) ?? []
    if (!review || typed.length === 0) return undefined
    const forgotten = typed.filter((log) => !isRecalled(log, language))
    const total = typed.length
    const text =
      forgotten.length > 0
        ? t('autoReview.result', { total, recalled: total - forgotten.length })
        : t('autoReview.resultAllRecalled', { total })
    return {
      text: leftCount === 0 ? `${text}${t('autoReview.dayDone')}` : text,
      forgotten: forgotten.map(({ index, wrongCount, isPeeked }) => ({ word: review.words[index], wrongCount, isPeeked })),
    }
  }, [language, leftCount, review, t])

  if (!summary) return undefined
  // The words that were missed in the chapter are listed there already.
  const listed = new Set(listedWords.map(({ word }) => word.name))
  return { ...summary, forgotten: summary.forgotten.filter(({ word }) => !listed.has(word.name)) }
}
