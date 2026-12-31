import AutoReviewTip, { useIsAutoReviewTipOn } from '../components/ResultScreen/AutoReviewTip'
import BackupReminder from '../components/ResultScreen/BackupReminder'
import MoreReviewButton from '../components/ResultScreen/MoreReviewButton'
import ReviewMoreButton from '../components/ResultScreen/ReviewMoreButton'
import ShareButton from '../components/ShareButton'
import { MissedWordNote, MissedWordNotesSource } from '../components/WordPanel/components/Example'
import { useResults } from '../hooks/useResults'
import { getAccuracy } from '../store'
import HomeScreenTip from './HomeScreenTip'
import PhoneHeader from './PhoneHeader'
import style from './index.module.css'
import WrittenWord from '@/components/WrittenWord'
import { RowButton } from '@/components/phone/KeyRow'
import SupportButton from '@/components/phone/SupportButton'
import { PHONE_BUTTON, PHONE_ICON_BUTTON, PHONE_PRIMARY_BUTTON, TYPED, UNTYPED } from '@/components/phone/styles'
import { useIsJustShown } from '@/hooks/useIsJustShown'
import { currentDictInfoAtom } from '@/store'
import type { WordWithIndex } from '@/typings'
import { formatDuration } from '@/utils'
import { useAtomValue } from 'jotai'
import type { MouseEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

/** The last letters of a word that was typed on are not a choice, in milliseconds. */
const GRACE_TIME = 500

/** The results on a phone. The words are above, and the ways to go on are in the reach of the thumb. */
export default function PhoneResults() {
  const { t } = useTranslation()
  const isJustShown = useIsJustShown(GRACE_TIME)
  const results = useResults()
  const isAutoReviewTipOn = useIsAutoReviewTipOn()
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
          ...(results.canDictate ? [{ id: 'dictate', text: t('result.dictation'), action: results.dictate }] : []),
        ]
      : []),
  ]

  const ignoreEarlyTap = (event: MouseEvent) => {
    if (!isJustShown()) return
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col" onClickCapture={ignoreEarlyTap} data-testid="phone-results">
      <PhoneHeader />
      <section aria-label={t('result.label')} className={`flex min-h-0 flex-1 flex-col ${style.rise}`}>
        <div className="group min-h-0 flex-1 overflow-y-auto overscroll-contain px-column pt-5">
          <div className="flex items-start gap-2">
            <h2 className="min-w-0 flex-1 text-[22px] leading-snug font-semibold text-balance text-foreground">
              <Phrases text={summary} />
            </h2>
            {canRepeat && <ShareButton className={PHONE_ICON_BUTTON} />}
          </div>
          <dl className="mt-4 flex gap-8">
            <Number name={t('result.accuracy')}>{practicedCount === 0 ? '–' : `${getAccuracy(state.chapterData)}%`}</Number>
            <Number name={t('result.time')}>{formatDuration(state.timerData.time)}</Number>
            <Number name="WPM">{practicedCount === 0 ? '–' : state.timerData.wpm}</Number>
          </dl>
          {isDailyReview && results.reviewResult && (
            <p className="mt-3 text-sm text-muted-foreground">
              {t('dailyReview.today', { total: results.reviewResult.todayCount, days: results.reviewResult.streak })}
            </p>
          )}
          {results.chapterText && (
            <div className="mt-4 flex min-h-11 items-center justify-between gap-3">
              <p className="min-w-0 text-[15px] leading-snug text-secondary-foreground">
                <Phrases
                  text={t(results.chapterText.total ? 'chapterText.offerForSeveral' : 'chapterText.offer', {
                    name: results.chapterText.titleZh,
                    total: results.chapterText.total ?? results.chapterText.words.length,
                  })}
                />
              </p>
              <RowButton onClick={results.typeChapterText} className="flex shrink-0">
                {t('chapterText.start')}
              </RowButton>
            </div>
          )}
          {listedWords.length > 0 && (
            <div className="mt-4 flex h-11 items-center justify-between gap-3">
              <h3 className="min-w-0 truncate text-[15px] font-semibold text-foreground">{t('sentence.result.trouble')}</h3>
              {canPracticeMissed && (
                <RowButton onClick={results.practiceMissed}>{t('missedPractice.start', { total: missedWords.length })}</RowButton>
              )}
            </div>
          )}
          {listedWords.length > 0 && <WordRows words={listedWords} />}
          {results.chapterReview && (
            <section className="mt-5">
              <h3 className="text-[15px] leading-snug font-semibold text-foreground">
                <Phrases text={results.chapterReview.text} />
              </h3>
              {results.chapterReview.forgotten.length > 0 && <WordRows words={results.chapterReview.forgotten} className="mt-3" />}
            </section>
          )}
          <MissedWordNotesSource className="border-t border-border pt-2.5 text-[13px]!" />
          <HomeScreenTip />
          {isAutoReviewTipOn ? <AutoReviewTip className="mt-4" /> : <BackupReminder className="mt-4" />}
          <SupportButton />
        </div>
        <div className="shrink-0 border-t border-border px-column pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-2 gap-2.5 low:flex low:*:flex-1">
            {others.map(({ id, text, action }, i) => (
              <button
                key={id}
                type="button"
                onClick={action}
                className={`${PHONE_BUTTON} h-12! text-[15px]! ${others.length % 2 === 1 && i === others.length - 1 ? 'col-span-2' : ''}`}
              >
                <span className="truncate">{text}</span>
              </button>
            ))}
            {isDailyReview && !!results.reviewResult?.moreCount && (
              <MoreReviewButton total={results.reviewResult.moreCount} className={`${PHONE_BUTTON} col-span-2 h-12! text-[15px]!`} />
            )}
            {isReviewMode && <ReviewMoreButton className={`${PHONE_BUTTON} col-span-2 h-12! text-[15px]!`} />}
            <button type="button" onClick={results.goNext} className={`${PHONE_PRIMARY_BUTTON} col-span-2`}>
              <span className="truncate">{nextText}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

type WordRowsProps = {
  words: { word: WordWithIndex; wrongCount: number; isPeeked?: boolean }[]
  className?: string
}

function WordRows({ words, className = 'mt-1' }: WordRowsProps) {
  const { t } = useTranslation()
  const { language } = useAtomValue(currentDictInfoAtom)
  return (
    <ul className={`divide-y divide-border border-t border-border ${className}`}>
      {words.map(({ word, wrongCount, isPeeked }) => (
        <li key={`${word.name}-${word.notation}`} className="py-2.5">
          <div className="flex flex-wrap items-baseline gap-x-2.5">
            <p className={`min-w-0 font-mono text-[17px] leading-snug wrap-break-word ${wrongCount > 0 ? UNTYPED : TYPED}`}>
              <WrittenWord name={word.name} notation={word.notation} language={language} />
            </p>
            {(wrongCount > 0 || isPeeked) && (
              <p className="text-sm text-muted-foreground">
                {wrongCount > 0 ? t('errorBook.mistakeCount', { count: wrongCount }) : t('sentence.result.peeked')}
              </p>
            )}
          </div>
          <p className="mt-0.5 line-clamp-2 text-sm leading-snug text-secondary-foreground">{word.trans.join('；')}</p>
          <MissedWordNote word={word} className="mt-1.5 text-sm leading-snug" />
        </li>
      ))}
    </ul>
  )
}

/** A line of a title breaks between its phrases, and not in the middle of a Chinese word. */
function Phrases({ text }: { text: string }) {
  const phrases = text.match(/[^，！]+[，！]?/g) ?? [text]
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
      <dt className="text-[13px] text-muted-foreground">{name}</dt>
      <dd className="text-[22px] leading-tight font-semibold text-foreground tabular-nums">{children}</dd>
    </div>
  )
}
