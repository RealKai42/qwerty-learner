import BackupReminder from '../components/ResultScreen/BackupReminder'
import MoreReviewButton from '../components/ResultScreen/MoreReviewButton'
import ReviewMoreButton from '../components/ResultScreen/ReviewMoreButton'
import ShareButton from '../components/ShareButton'
import { useResults } from '../hooks/useResults'
import HomeScreenTip from './HomeScreenTip'
import PhoneHeader from './PhoneHeader'
import style from './index.module.css'
import { donationDialogAtom } from '@/components/Donation'
import { PHONE_BUTTON, PHONE_ICON_BUTTON, PHONE_PRIMARY_BUTTON, TYPED, UNTYPED } from '@/components/phone/styles'
import { activeDictationConfigAtom } from '@/store'
import { formatDuration, recordOpenInfoPanelAction } from '@/utils'
import { useAtomValue, useSetAtom } from 'jotai'
import type { MouseEvent, ReactNode } from 'react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import IconDonationHouse from '~icons/my-icons/donation-house'

/** The last letters of a word that was typed on are not a choice, in milliseconds. */
const GRACE_TIME = 500

/** The results on a phone. The words are above, and the ways to go on are in the reach of the thumb. */
export default function PhoneResults() {
  const { t } = useTranslation()
  const shownAtRef = useRef(performance.now())
  const setDonationDialog = useSetAtom(donationDialogAtom)
  const { isOpen: isDictation } = useAtomValue(activeDictationConfigAtom)
  const results = useResults()
  const { state, listedWords, missedWords, practicedCount, summary, canRepeat, canPracticeMissed, isDailyReview, isReviewMode } = results

  // The words were on show, so the next step is to type them from memory. After that, the ones that were missed.
  const main =
    canRepeat && !isDictation && practicedCount > 0
      ? 'dictate'
      : canPracticeMissed && (isDictation || results.isMissedPractice)
      ? 'missed'
      : 'next'
  const nextText = isReviewMode
    ? t('result.others')
    : isDailyReview && results.previous
    ? t('dailyReview.continue', { name: results.previous.name })
    : results.isLastChapter && results.listPage
    ? t(results.listPage.back)
    : t(results.isLastChapter ? 'result.otherDictionary' : 'result.next')

  const actions: { id: string; text: string; action: () => void }[] = [
    ...(canRepeat ? [{ id: 'dictate', text: t('result.dictation'), action: results.dictate }] : []),
    ...(canPracticeMissed
      ? [{ id: 'missed', text: t('missedPractice.start', { total: missedWords.length }), action: results.practiceMissed }]
      : []),
    { id: 'next', text: nextText, action: results.goNext },
    ...(canRepeat ? [{ id: 'repeat', text: t('result.repeat'), action: results.repeat }] : []),
  ]
  const mainAction = actions.find(({ id }) => id === main)
  const others = actions.filter(({ id }) => id !== main)

  const ignoreEarlyTap = (event: MouseEvent) => {
    if (performance.now() - shownAtRef.current > GRACE_TIME) return
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col" onClickCapture={ignoreEarlyTap} data-testid="phone-results">
      <PhoneHeader />
      <section aria-label={t('result.label')} className={`flex min-h-0 flex-1 flex-col ${style.rise}`}>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-5">
          <div className="flex items-start gap-2">
            <h2 className="min-w-0 flex-1 text-[22px] font-semibold leading-snug text-gray-900 [text-wrap:balance] dark:text-gray-100">
              {summary}
            </h2>
            {canRepeat && <ShareButton className={PHONE_ICON_BUTTON} />}
          </div>
          <dl className="mt-4 flex gap-8">
            <Number name={t('result.accuracy')}>{practicedCount === 0 ? '–' : `${state.timerData.accuracy}%`}</Number>
            <Number name={t('result.time')}>{formatDuration(state.timerData.time)}</Number>
            <Number name="WPM">{practicedCount === 0 ? '–' : state.timerData.wpm}</Number>
          </dl>
          {isDailyReview && results.reviewResult && (
            <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
              {t('dailyReview.today', { total: results.reviewResult.todayCount, days: results.reviewResult.streak })}
            </p>
          )}
          {listedWords.length > 0 && (
            <ul className="mt-4 divide-y divide-gray-200 border-t border-gray-200 dark:divide-gray-700 dark:border-gray-700">
              {listedWords.map(({ word, wrongCount, isPeeked }) => (
                <li key={word.name} className="py-2.5">
                  <p className={`break-words font-mono text-[17px] leading-snug ${wrongCount > 0 ? UNTYPED : TYPED}`}>{word.name}</p>
                  {(wrongCount > 0 || isPeeked) && (
                    <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                      {wrongCount > 0 ? t('errorBook.mistakeCount', { count: wrongCount }) : t('sentence.result.peeked')}
                    </p>
                  )}
                  <p className="mt-0.5 line-clamp-2 text-sm leading-snug text-gray-600 dark:text-gray-300">{word.trans.join('；')}</p>
                </li>
              ))}
            </ul>
          )}
          <HomeScreenTip />
          <BackupReminder className="mt-4" />
          <button
            type="button"
            className="my-3 flex h-11 items-center gap-2 text-[15px] text-gray-600 dark:text-gray-300"
            onClick={() => {
              recordOpenInfoPanelAction('donate', 'resultScreen')
              setDonationDialog({ source: 'resultScreen' })
            }}
          >
            <IconDonationHouse className="h-5 w-5 text-amber-500 dark:text-amber-300" />
            {t('footer.links.donate')}
          </button>
        </div>
        <div className="shrink-0 border-t border-gray-200 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 dark:border-gray-700">
          <div className="grid grid-cols-2 gap-2.5">
            {others.map(({ id, text, action }, i) => (
              <button
                key={id}
                type="button"
                onClick={action}
                className={`${PHONE_BUTTON} !h-12 !text-[15px] ${others.length % 2 === 1 && i === 0 ? 'col-span-2' : ''}`}
              >
                <span className="truncate">{text}</span>
              </button>
            ))}
            {isDailyReview && !!results.reviewResult?.moreCount && (
              <MoreReviewButton total={results.reviewResult.moreCount} className={`${PHONE_BUTTON} col-span-2 !h-12 !text-[15px]`} />
            )}
            {isReviewMode && <ReviewMoreButton className={`${PHONE_BUTTON} col-span-2 !h-12 !text-[15px]`} />}
            {mainAction && (
              <button type="button" onClick={mainAction.action} className={`${PHONE_PRIMARY_BUTTON} col-span-2`}>
                <span className="truncate">{mainAction.text}</span>
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

function Number({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-[13px] text-gray-500 dark:text-gray-400">{name}</dt>
      <dd className="text-[22px] font-semibold tabular-nums leading-tight text-gray-900 dark:text-gray-100">{children}</dd>
    </div>
  )
}
