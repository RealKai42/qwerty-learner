import { reviewModeInfoAtom } from '@/store'
import { getSavedCopy, isNewerCopy } from '@/utils/db/review-record'
import { useAtom } from 'jotai'
import { useEffect } from 'react'

/**
 * The practice opens with the review from the local storage, which is there at once. When that was full, the database has
 * a later place, and going on from the old one would write over it.
 */
export function useNewestReviewRecord() {
  const [{ isReviewMode, reviewRecord }, setReviewModeInfo] = useAtom(reviewModeInfoAtom)

  useEffect(() => {
    if (!isReviewMode || !reviewRecord) return
    getSavedCopy(reviewRecord)
      .then((saved) => {
        if (!saved) return
        setReviewModeInfo((old) =>
          old.isReviewMode && old.reviewRecord && isNewerCopy(saved, old.reviewRecord) ? { ...old, reviewRecord: saved } : old,
        )
      })
      .catch((error) => console.error('读取错题复习时出错：', error))
    // Only when the review opens. From then on, this page knows best.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReviewMode, reviewRecord?.id])
}
