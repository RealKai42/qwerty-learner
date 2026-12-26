import type { TErrorWordData } from '../hooks/useErrorWords'
import { PHONE_BUTTON, PHONE_PRIMARY_BUTTON } from '@/components/phone/styles'
import { OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import { useIsPhone } from '@/hooks/useIsPhone'
import { currentChapterAtom, currentDictIdAtom, reviewModeInfoAtom } from '@/store'
import { currentPlaceAtom } from '@/store/dictPlaceAtom'
import type { Dictionary } from '@/typings'
import { timeStamp2String } from '@/utils'
import type { ReviewRecord } from '@/utils/db/record'
import { REVIEW_LENGTH, generateNewWordReviewRecord, useGetLatestReviewRecord } from '@/utils/db/review-record'
import * as Progress from '@radix-ui/react-progress'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

export function ReviewDetail({ errorData, dict }: { errorData: TErrorWordData[]; dict: Dictionary }) {
  const { t } = useTranslation()
  const latestReviewRecord = useGetLatestReviewRecord(dict.id)
  const setReviewModeInfo = useSetAtom(reviewModeInfoAtom)
  const [currentDictId, setCurrentDictId] = useAtom(currentDictIdAtom)
  const [currentChapter, setCurrentChapter] = useAtom(currentChapterAtom)
  const place = useAtomValue(currentPlaceAtom)
  // After a finished chapter, the next one is the place to go back to.
  const chapterAfter = place?.dictId === currentDictId ? place.chapter : currentChapter
  const navigate = useNavigate()

  const openReview = (reviewRecord: ReviewRecord | undefined) => {
    setReviewModeInfo((old) => ({
      isReviewMode: true,
      reviewRecord,
      // The chapter is -1 during a review, which is not a place to go back to.
      returnTo: old.isReviewMode || currentChapter < 0 ? old.returnTo : { dictId: currentDictId, chapter: chapterAfter },
    }))
    setCurrentDictId(dict.id)
    setCurrentChapter(-1)
    navigate('/')
  }

  const startReview = async () => openReview(await generateNewWordReviewRecord(dict.id, errorData))
  const continueReview = () => openReview(latestReviewRecord)

  const isPhone = useIsPhone()
  const primary = isPhone ? PHONE_PRIMARY_BUTTON : PRIMARY_BUTTON
  const secondary = isPhone ? PHONE_BUTTON : OUTLINE_BUTTON

  return (
    <div className="mx-auto flex h-full max-w-md flex-col items-center justify-center gap-5 pb-10 text-center phone:h-auto phone:pb-2 phone:pt-6">
      <p className="text-lg font-medium text-gray-900 dark:text-gray-100">{t('gallery.reviewMistakeCount', { total: errorData.length })}</p>
      <p className="text-sm leading-relaxed text-gray-500 dark:text-gray-400">{t('gallery.reviewDescription', { total: REVIEW_LENGTH })}</p>
      {latestReviewRecord && (
        <div className="flex w-full flex-col items-center gap-2 text-[13px] tabular-nums text-gray-500 dark:text-gray-400">
          <div className="flex w-full items-center gap-3">
            <Progress.Root
              value={latestReviewRecord.index + 1}
              max={latestReviewRecord.words.length}
              className="h-1 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"
            >
              <Progress.Indicator
                className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400"
                style={{ width: `${((latestReviewRecord.index + 1) / latestReviewRecord.words.length) * 100}%` }}
              />
            </Progress.Root>
            {latestReviewRecord.index + 1} / {latestReviewRecord.words.length}
          </div>
          {t('gallery.reviewCreatedAt', { time: timeStamp2String(latestReviewRecord.createTime) })}
        </div>
      )}
      <div className="mt-2 flex gap-2 phone:w-full">
        <button type="button" className={latestReviewRecord ? secondary : primary} onClick={startReview}>
          {t(latestReviewRecord ? 'gallery.startNewReview' : 'gallery.startReview')}
        </button>
        {latestReviewRecord && (
          <button type="button" className={primary} onClick={continueReview}>
            {t('gallery.continueReview')}
          </button>
        )}
      </div>
    </div>
  )
}
