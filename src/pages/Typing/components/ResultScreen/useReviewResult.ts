import { TypingContext } from '../../store'
import { usePlanSettings } from '../DailyReview/useDailyReview'
import { currentDictInfoAtom } from '@/store'
import type { PracticeWord } from '@/store/wordBookAtom'
import { DAILY_REVIEW_ID } from '@/store/wordBookAtom'
import { countToday } from '@/utils/memorize'
import { getCurrentName } from '@/utils/renamedWords'
import type { ReviewResult } from '@/utils/review'
import { getReviewResult } from '@/utils/review'
import { useAtomValue } from 'jotai'
import { useContext, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** What the review of today has changed, or `undefined` while it is worked out and after other practice. */
export function useReviewResult(): ReviewResult | undefined {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state } = useContext(TypingContext)!
  const { id, language } = useAtomValue(currentDictInfoAtom)
  const { isSavingRecord } = state
  const { words } = state.chapterData
  const settings = usePlanSettings()
  const [result, setResult] = useState<ReviewResult>()

  useEffect(() => {
    if (id !== DAILY_REVIEW_ID || isSavingRecord) return
    let isStale = false
    // The words were copied when the review started, maybe before the spelling of one was corrected.
    const names = (words as Partial<PracticeWord>[]).map(({ name = '', dict = '' }) => getCurrentName(dict, name))
    // What is left goes on with the cards.
    Promise.all([getReviewResult(names, language), language === 'en' ? countToday(settings) : undefined])
      .then(([newResult, cardCount]) => {
        if (!isStale) setResult({ ...newResult, moreCount: cardCount?.total ?? newResult.moreCount })
      })
      .catch((error) => console.error('读取复习结果时出错：', error))
    return () => {
      isStale = true
    }
  }, [id, language, isSavingRecord, words, settings])

  return result
}

/** "3 tomorrow, 17 in 2 days" */
export function useReviewSummary(result: ReviewResult | undefined): string | undefined {
  const { t } = useTranslation()
  if (!result) return undefined

  const { failedCount, later, learnedCount, leftCount } = result
  const parts = [
    failedCount > 0 && t('dailyReview.failed', { total: failedCount }),
    later &&
      (later.minDays === later.maxDays
        ? t('dailyReview.later', { total: later.count, days: later.minDays })
        : t('dailyReview.laterRange', { total: later.count, min: later.minDays, max: later.maxDays })),
    learnedCount > 0 && t('dailyReview.learned', { total: learnedCount }),
    leftCount > 0 && t('dailyReview.left', { total: leftCount }),
  ]
  return parts.filter(Boolean).join(t('dailyReview.comma'))
}
