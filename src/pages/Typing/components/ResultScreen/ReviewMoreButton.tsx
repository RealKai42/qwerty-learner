import { TypingContext, TypingStateActionType } from '../../store'
import useErrorWordData from '@/pages/Gallery-N/hooks/useErrorWords'
import { currentDictInfoAtom, reviewModeInfoAtom } from '@/store'
import { REVIEW_LENGTH, countPendingReviewWords, generateNewWordReviewRecord } from '@/utils/db/review-record'
import { useAtomValue, useSetAtom } from 'jotai'
import { useContext, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** Goes on with the mistakes that were not in this review. */
export default function ReviewMoreButton({ className }: { className: string }) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state, dispatch } = useContext(TypingContext)!
  const dict = useAtomValue(currentDictInfoAtom)
  const setReviewModeInfo = useSetAtom(reviewModeInfoAtom)
  // Read again once the last word is saved.
  const { errorWordData } = useErrorWordData(dict, state.isSavingRecord)
  const [pendingCount, setPendingCount] = useState(0)

  useEffect(() => {
    let isStale = false
    countPendingReviewWords(dict.id, errorWordData)
      .then((count) => {
        if (!isStale) setPendingCount(count)
      })
      .catch((error) => console.error('读取要复习的错词时出错：', error))
    return () => {
      isStale = true
    }
  }, [dict.id, errorWordData])

  if (pendingCount === 0) return null

  const reviewMore = async () => {
    const reviewRecord = await generateNewWordReviewRecord(dict.id, errorWordData, { isPendingOnly: true })
    setReviewModeInfo((old) => ({ ...old, reviewRecord }))
    dispatch({ type: TypingStateActionType.NEXT_CHAPTER })
  }

  return (
    <button type="button" className={className} onClick={reviewMore}>
      {t('result.reviewMore', { total: Math.min(pendingCount, REVIEW_LENGTH) })}
    </button>
  )
}
