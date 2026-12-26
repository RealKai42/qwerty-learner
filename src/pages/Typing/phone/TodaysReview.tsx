import { useReviewCount, useStartReview } from '../components/DailyReview/useDailyReview'
import { FOCUS_RING } from '@/components/ui/styles'
import { currentDictIdAtom, missedPracticeAtom } from '@/store'
import { DAILY_REVIEW_ID } from '@/store/wordBookAtom'
import { useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'
import IconReview from '~icons/tabler/calendar-repeat'
import IconChevronRight from '~icons/tabler/chevron-right'

/** The words that are due today, in sight before the first key. It leaves with the typing. */
export default function TodaysReview() {
  const { t } = useTranslation()
  const dictId = useAtomValue(currentDictIdAtom)
  const isMissedPractice = useAtomValue(missedPracticeAtom) !== null
  const count = useReviewCount(dictId)
  const start = useStartReview()
  if (count === 0 || dictId === DAILY_REVIEW_ID || isMissedPractice) return null

  return (
    <button
      type="button"
      onClick={() => start()}
      className={`absolute left-1/2 top-14 z-10 flex h-11 -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-indigo-50 pl-4 pr-3 text-[15px] font-medium text-indigo-600 active:bg-indigo-100 dark:bg-indigo-500/20 dark:text-indigo-300 dark:active:bg-indigo-500/30 ${FOCUS_RING}`}
    >
      <IconReview className="h-5 w-5" />
      {t('dailyReview.start', { total: count })}
      <IconChevronRight className="h-4 w-4" />
    </button>
  )
}
