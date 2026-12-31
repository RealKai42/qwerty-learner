import { useReviewCount, useStartReview } from '../components/DailyReview/useDailyReview'
import { FOCUS_RING } from '@/components/ui/styles'
import { chapterReviewAtom, currentDictIdAtom, missedPracticeAtom } from '@/store'
import { DAILY_REVIEW_ID } from '@/store/wordBookAtom'
import { useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'
import IconReview from '~icons/tabler/calendar-repeat'
import IconChevronRight from '~icons/tabler/chevron-right'

const HEIGHT = 44

/** The words that are due today, in sight before the first key. It leaves with the typing. */
export default function TodaysReview({ room }: { room: number }) {
  const { t } = useTranslation()
  const dictId = useAtomValue(currentDictIdAtom)
  const isMissedPractice = useAtomValue(missedPracticeAtom) !== null
  const isReviewing = useAtomValue(chapterReviewAtom) !== null
  const { total: count } = useReviewCount(dictId)
  const start = useStartReview()
  if (count === 0 || dictId === DAILY_REVIEW_ID || isMissedPractice || isReviewing) return null

  return (
    // Nearer to the words at the top than to the word to type, which is what the eye is on.
    // A low screen has no room for it above the word. It takes the place of the words at the top until the typing begins.
    <div
      className={`absolute inset-x-0 z-10 flex justify-center ${
        room >= HEIGHT ? 'top-1/2 -mt-2 -translate-y-1/2' : 'bottom-full bg-white dark:bg-gray-900'
      }`}
    >
      <button
        type="button"
        onClick={() => start()}
        className={`flex h-11 items-center gap-2 rounded-full bg-brand-soft pr-3 pl-4 text-[15px] font-medium whitespace-nowrap text-brand active:bg-brand-soft-hover ${FOCUS_RING}`}
      >
        <IconReview className="h-5 w-5" />
        {t('dailyReview.start', { total: count })}
        <IconChevronRight className="h-4 w-4" />
      </button>
    </div>
  )
}
