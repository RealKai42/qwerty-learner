import { TypingDispatchContext, TypingStateActionType } from '../../store'
import { useStartReview } from '../DailyReview/useDailyReview'
import { currentDictInfoAtom } from '@/store'
import { useAtomValue } from 'jotai'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'

/** Goes on with the next words that are due. */
export default function MoreReviewButton({ total, className }: { total: number; className: string }) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const dispatch = useContext(TypingDispatchContext)!
  const { language } = useAtomValue(currentDictInfoAtom)
  const startReview = useStartReview()

  const reviewMore = async () => {
    const hasMore = await startReview({ isMore: true })
    // English words are on a page of their own.
    if (hasMore && language !== 'en') dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: true })
  }

  return (
    <button type="button" className={className} onClick={reviewMore}>
      {t('result.reviewMore', { total })}
    </button>
  )
}
