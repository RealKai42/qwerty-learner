import OtherReviewLink from './OtherReviewLink'
import { useStartReview } from '@/pages/Typing/components/DailyReview/useDailyReview'
import type { LanguageType } from '@/typings'
import { readOtherReview } from '@/utils/review'
import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'

/** The way from the English words to those of another language that are due. */
export function useOtherReview(isWanted: boolean): ReactNode {
  const [review, setReview] = useState<{ language: LanguageType; count: number }>()
  const startReview = useStartReview()
  useEffect(() => {
    if (!isWanted) return
    let isStale = false
    readOtherReview()
      .then((review) => !isStale && setReview(review))
      .catch((error) => console.error('Failed to read the review of another language:', error))
    return () => {
      isStale = true
    }
  }, [isWanted])
  return review && <OtherReviewLink {...review} onClick={() => void startReview({ language: review.language })} />
}
