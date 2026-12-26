import BackupReminder from '../components/ResultScreen/BackupReminder'
import MoreReviewButton from '../components/ResultScreen/MoreReviewButton'
import ReviewMoreButton from '../components/ResultScreen/ReviewMoreButton'
import ShareButton from '../components/ShareButton'
import { useResults } from '../hooks/useResults'
import HomeScreenTip from './HomeScreenTip'
import PhoneHeader from './PhoneHeader'
import style from './index.module.css'
import { donationDialogAtom } from '@/components/Donation'
import { RowButton } from '@/components/phone/KeyRow'
import { PHONE_BUTTON, PHONE_ICON_BUTTON, PHONE_PRIMARY_BUTTON, TYPED, UNTYPED } from '@/components/phone/styles'
import { formatDuration, recordOpenInfoPanelAction } from '@/utils'
import { useSetAtom } from 'jotai'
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
  const results = useResults()
  const { state, listedWords, missedWords, practicedCount, summary, canRepeat, canPracticeMissed, isDailyReview, isReviewMode } = results

  const nextText = isReviewMode
    ? t('result.others')
    : isDailyReview && results.previous
    ? t('dailyReview.continue', { name: results.previous.name })
    : results.isLastChapter && results.listPage
    ? t(results.listPage.back)
    : t(results.isLastChapter ? 'result.otherDictionary' : 'result.next')

  const others: { id: string; text: string; action: () => void }[] = [
    ...(canRepeat
      ? [
          { id: 'repeat', text: t('result.repeat'), action: results.repeat },
          { id: 'dictate', text: t('result.dictation'), action: results.dictate },
        ]
      : []),
  ]

  const ignoreEarlyTap = (event: MouseEvent) => {
    if (performance.now() - shownAtRef.current > GRACE_TIME) return
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col" onClickCapture={ignoreEarlyTap} data-testid="phone-results">
      <PhoneHeader />
      <section aria-label={t('result.label')} className={`flex min-h-0 flex-1 flex-col ${style.rise}`}>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-column pt-5">
          <div className="flex items-start gap-2">
            <h2 className="min-w-0 flex-1 text-[22px] font-semibold leading-snug text-gray-900 [text-wrap:balance] dark:text-gray-100">
              <Phrases text={summary} />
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
            <div className="mt-4 flex h-11 items-center justify-between gap-3">
              <h3 className="min-w-0 truncate text-[15px] font-semibold text-gray-900 dark:text-gray-100">
                {t('sentence.result.trouble')}
              </h3>
              {canPracticeMissed && (
                <RowButton onClick={results.practiceMissed}>{t('missedPractice.start', { total: missedWords.length })}</RowButton>
              )}
            </div>
          )}
          {listedWords.length > 0 && (
            <ul className="mt-1 divide-y divide-gray-200 border-t border-gray-200 dark:divide-gray-700 dark:border-gray-700">
              {listedWords.map(({ word, wrongCount, isPeeked }) => (
                <li key={word.name} className="py-2.5">
                  <div className="flex flex-wrap items-baseline gap-x-2.5">
                    <p className={`min-w-0 break-words font-mono text-[17px] leading-snug ${wrongCount > 0 ? UNTYPED : TYPED}`}>
                      {word.name}
                    </p>
                    {(wrongCount > 0 || isPeeked) && (
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {wrongCount > 0 ? t('errorBook.mistakeCount', { count: wrongCount }) : t('sentence.result.peeked')}
                      </p>
                    )}
                  </div>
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
        <div className="shrink-0 border-t border-gray-200 px-column pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 dark:border-gray-700">
          <div className="grid grid-cols-2 gap-2.5 low:flex low:[&>*]:flex-1">
            {others.map(({ id, text, action }, i) => (
              <button
                key={id}
                type="button"
                onClick={action}
                className={`${PHONE_BUTTON} !h-12 !text-[15px] ${others.length % 2 === 1 && i === others.length - 1 ? 'col-span-2' : ''}`}
              >
                <span className="truncate">{text}</span>
              </button>
            ))}
            {isDailyReview && !!results.reviewResult?.moreCount && (
              <MoreReviewButton total={results.reviewResult.moreCount} className={`${PHONE_BUTTON} col-span-2 !h-12 !text-[15px]`} />
            )}
            {isReviewMode && <ReviewMoreButton className={`${PHONE_BUTTON} col-span-2 !h-12 !text-[15px]`} />}
            <button type="button" onClick={results.goNext} className={`${PHONE_PRIMARY_BUTTON} col-span-2`}>
              <span className="truncate">{nextText}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

/** A line of a title breaks between its phrases, and not in the middle of a Chinese word. */
function Phrases({ text }: { text: string }) {
  const phrases = text.match(/[^，]+，?/g) ?? [text]
  return (
    <>
      {phrases.map((phrase, index) => (
        <span key={index} className="inline-block">
          {phrase}
        </span>
      ))}
    </>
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
