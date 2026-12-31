import { useResults } from '../../hooks/useResults'
import { beginIgnoringRepeatSpace } from '../../repeatSpace'
import { getAccuracy } from '../../store'
import ShareButton from '../ShareButton'
import { MissedWordNotesSource } from '../WordPanel/components/Example'
import AutoReviewTip, { useIsAutoReviewTipOn } from './AutoReviewTip'
import BackupReminder from './BackupReminder'
import MoreReviewButton from './MoreReviewButton'
import RemarkRing from './RemarkRing'
import ReviewMoreButton from './ReviewMoreButton'
import WordChip from './WordChip'
import styles from './index.module.css'
import { donationDialogAtom } from '@/components/Donation'
import Tooltip from '@/components/Tooltip'
import { Button, buttonVariants } from '@/components/ui/button'
import { Kbd, Shortcut } from '@/components/ui/kbd'
import { FOCUS_RING, ICON_BUTTON } from '@/components/ui/styles'
import { useIsJustShown } from '@/hooks/useIsJustShown'
import { getDictionaryName } from '@/i18n/dictionary'
import { formatDuration, getChapterName, recordOpenInfoPanelAction } from '@/utils'
import { isDialogOpen, isKeyTaken } from '@/utils/hotkeys'
import { useSetAtom } from 'jotai'
import { useEffect } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import IconDonationHouse from '~icons/my-icons/donation-house'
import IconText from '~icons/tabler/article'
import IconReview from '~icons/tabler/calendar-repeat'
import IconDownload from '~icons/tabler/download'
import IconX from '~icons/tabler/x'

/** Space and R do nothing for this long after the results appear, in milliseconds. */
const GRACE_TIME = 600

/** An icon button on the coloured strip under the words. */
const STRIP_BUTTON = `flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-secondary-foreground transition-colors hover:bg-white/60 hover:text-foreground active:bg-white/90 dark:hover:bg-white/10 dark:active:bg-white/20 ${FOCUS_RING}`

/** The key that starts the practice is held a little longer, and its repeats are not letters of the first word. */
function ignoreUntilKeyUp(code: string) {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.code !== code || !event.repeat) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  const onKeyUp = (event: KeyboardEvent) => {
    if (event.code !== code) return
    window.removeEventListener('keydown', onKeyDown, true)
    window.removeEventListener('keyup', onKeyUp, true)
  }
  window.addEventListener('keydown', onKeyDown, true)
  window.addEventListener('keyup', onKeyUp, true)
}

const ResultScreen = () => {
  const { t } = useTranslation()
  const isJustShown = useIsJustShown(GRACE_TIME)
  const setDonationDialog = useSetAtom(donationDialogAtom)
  const {
    state,
    currentDictInfo,
    currentChapter,
    previous,
    listPage,
    isDailyReview,
    isReviewMode,
    isMissedPractice,
    isLastChapter,
    isPartial,
    reviewResult,
    chapterReview,
    practicedCount,
    wrongWords,
    missedWords,
    listedWords,
    SummaryIcon,
    summary,
    canRepeat,
    canPracticeMissed,
    chapterText,
    typeChapterText,
    exportWords,
    repeat,
    canDictate,
    dictate,
    practiceMissed,
    goNext,
    exit,
  } = useResults()

  const isAutoReviewTipOn = useIsAutoReviewTipOn()

  useHotkeys(
    'enter',
    () => {
      goNext()
    },
    { preventDefault: true, ignoreEventWhen: isKeyTaken },
  )

  useHotkeys('esc', (event) => {
    // A dialog above the results closes itself on the same key.
    if (!event.defaultPrevented && !isDialogOpen()) exit()
  })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      // A Chinese input method that is still on hides the letter, and a Russian or Korean keyboard gives another one.
      const hasLatinLetter = /^[a-z]$/i.test(event.key)
      const isKey = (letter: string) => (hasLatinLetter ? event.key.toUpperCase() === letter : event.code === `Key${letter}`)
      const isR = isKey('R')
      if (isR && canPracticeMissed && !isDialogOpen()) {
        event.preventDefault()
        event.stopImmediatePropagation()
        // The end of a word that was typed on is not a choice.
        if (isJustShown()) return
        ignoreUntilKeyUp(event.code)
        practiceMissed()
        return
      }
      const isT = isKey('T')
      if (isT && chapterText && !isDialogOpen()) {
        event.preventDefault()
        event.stopImmediatePropagation()
        if (isJustShown()) return
        ignoreUntilKeyUp(event.code)
        typeChapterText()
        return
      }
      if (event.key !== ' ' && event.code !== 'Space') return
      if (isDialogOpen()) return

      // Capture runs before Firefox chooses a new focus target for this key.
      event.preventDefault()
      event.stopImmediatePropagation()
      // A Space meant for the last word must not throw the results away.
      if (isJustShown()) return
      beginIgnoringRepeatSpace()
      void repeat()
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [canPracticeMissed, isJustShown, practiceMissed, repeat, chapterText, typeChapterText])

  useHotkeys(
    'shift+enter',
    () => {
      dictate()
    },
    { preventDefault: true, ignoreEventWhen: isKeyTaken },
  )

  const forgotten = chapterReview?.forgotten ?? []

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto">
      <div className="fixed inset-0 animate-in bg-indigo-50/80 backdrop-blur-[2px] duration-200 fade-in dark:bg-gray-900/80"></div>
      <div className="relative flex min-h-screen animate-in items-center justify-center p-4 duration-200 ease-out fade-in-0 motion-safe:zoom-in-98">
        <section
          aria-label={t('result.label')}
          className="relative w-full max-w-4xl rounded-3xl bg-card px-9 pt-8 pb-9 text-foreground shadow-2xl shadow-indigo-200/60 has-data-backup-line:[--line-below:3.5rem] dark:shadow-black/40"
        >
          <Tooltip
            content={isDailyReview ? t('common.close') : t(isReviewMode ? 'result.exitReview' : 'result.closeHint')}
            hotkey="esc"
            placement="bottom"
            className="absolute top-5 right-5"
          >
            <button type="button" className={ICON_BUTTON} onClick={exit} aria-label={t('common.close')}>
              <IconX className="h-5 w-5" />
            </button>
          </Tooltip>

          <h2 className="px-10 text-center text-[22px] leading-8 text-balance">
            {getDictionaryName(currentDictInfo)}{' '}
            {isReviewMode ? t('header.reviewMode') : !isDailyReview && getChapterName(currentDictInfo, currentChapter)}
            {isMissedPractice && `${t('common.comma')}${t('missedPractice.title')}`}
          </h2>
          {isDailyReview && (
            // The line keeps its height until the numbers are known.
            <p className="mt-1 h-5 text-center text-sm text-muted-foreground">
              {reviewResult && t('dailyReview.today', { total: reviewResult.todayCount, days: reviewResult.streak })}
            </p>
          )}

          {/* In a low window the words and the rings shrink, so that the buttons and the line about the backup below stay in view. */}
          <div className="mt-7 flex gap-3 [--panel-height:clamp(15.5rem,calc(100vh-14.5rem-var(--line-below,0rem)),26rem)]">
            <dl className="flex shrink-0 flex-col justify-between gap-3">
              <RemarkRing
                value={practicedCount === 0 ? '–' : getAccuracy(state.chapterData)}
                format={(value) => `${Math.round(value)}%`}
                name={t('result.accuracy')}
                percentage={practicedCount === 0 ? 0 : getAccuracy(state.chapterData)}
              />
              <RemarkRing value={state.timerData.time} format={(value) => formatDuration(Math.round(value))} name={t('result.time')} />
              <RemarkRing value={state.timerData.wpm} name="WPM" />
            </dl>

            <div className="ml-4 flex h-(--panel-height) min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-indigo-50 dark:bg-gray-700/50">
              {listedWords.length + forgotten.length > 0 ? (
                <div className="customized-scrollbar group min-h-0 flex-1 overflow-y-auto p-4">
                  {listedWords.length > 0 && (
                    <ul className="grid grid-cols-2 gap-3">
                      {listedWords.map(({ word, wrongCount, isPeeked }, index) => (
                        <WordChip key={`${index}-${word.name}`} word={word} wrongCount={wrongCount} isPeeked={isPeeked} index={index} />
                      ))}
                    </ul>
                  )}
                  {forgotten.length > 0 && (
                    <section aria-label={t('autoReview.forgotten')} className="not-first:mt-5">
                      <h3 className="mb-2 px-1 text-[13px] font-medium text-secondary-foreground">{t('autoReview.forgotten')}</h3>
                      <ul className="grid grid-cols-2 gap-3">
                        {forgotten.map(({ word, wrongCount, isPeeked }, index) => (
                          <WordChip
                            key={`${index}-${word.name}`}
                            word={word}
                            wrongCount={wrongCount}
                            isPeeked={isPeeked}
                            index={listedWords.length + index}
                          />
                        ))}
                      </ul>
                    </section>
                  )}
                  <MissedWordNotesSource className="mt-3 px-1" />
                </div>
              ) : (
                <div className="flex flex-1 items-center justify-center">
                  <SummaryIcon className={`h-24 w-24 text-indigo-200 dark:text-indigo-400/40 ${styles.chip}`} />
                </div>
              )}
              {chapterReview && (
                <p className="flex shrink-0 items-center gap-2 border-t border-indigo-200 py-2.5 pr-2.5 pl-5 text-[15px] text-secondary-foreground dark:border-indigo-400/20">
                  <IconReview className="h-5 w-5 shrink-0 text-brand" />
                  {chapterReview.text}
                </p>
              )}
              {chapterText && (
                <div className="flex shrink-0 items-center gap-3 border-t border-indigo-200 py-2 pr-2.5 pl-5 text-[15px] text-secondary-foreground dark:border-indigo-400/20">
                  <p className="flex min-w-0 flex-1 items-center gap-2">
                    <IconText className="h-5 w-5 shrink-0 text-brand" />
                    <span className="truncate">
                      {t(chapterText.total ? 'chapterText.offerForSeveral' : 'chapterText.offer', {
                        name: chapterText.titleZh,
                        total: chapterText.total ?? chapterText.words.length,
                      })}
                    </span>
                  </p>
                  <Button variant="outline" className="gap-2" type="button" onClick={typeChapterText}>
                    {t('chapterText.start')}
                    <Kbd>T</Kbd>
                  </Button>
                </div>
              )}
              <div className="flex min-h-12 shrink-0 items-center gap-3 bg-indigo-200 py-2 pr-2.5 pl-5 text-[15px] font-medium text-foreground dark:bg-indigo-500/30">
                <p className="flex min-w-0 flex-1 items-center gap-2">
                  <SummaryIcon className="h-5 w-5 shrink-0 text-brand" />
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    {summary}
                    {isPartial && wrongWords.length > 0 && (
                      <span className="text-[13px] font-normal">{t('result.countedAfterResume')}</span>
                    )}
                  </span>
                </p>
                <div className="flex shrink-0 items-center gap-1">
                  {canRepeat && (
                    <>
                      <ShareButton className={STRIP_BUTTON} />
                      <Tooltip content={t('errorBook.export')}>
                        <button className={STRIP_BUTTON} type="button" onClick={exportWords} aria-label={t('errorBook.export')}>
                          <IconDownload className="h-[18px] w-[18px]" />
                        </button>
                      </Tooltip>
                    </>
                  )}
                  <button
                    type="button"
                    className={`ml-1 flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white pr-3 pl-2.5 text-sm font-medium whitespace-nowrap text-gray-800 shadow-xs transition-colors hover:text-amber-600 dark:bg-amber-400/10 dark:text-amber-100 dark:shadow-none dark:ring-1 dark:ring-amber-300/40 dark:ring-inset dark:hover:bg-amber-400/20 dark:hover:text-amber-50 ${FOCUS_RING}`}
                    onClick={(e) => {
                      recordOpenInfoPanelAction('donate', 'resultScreen')
                      setDonationDialog({ source: 'resultScreen' })
                      e.currentTarget.blur()
                    }}
                  >
                    <IconDonationHouse className={`h-[18px] w-[18px] text-amber-500 dark:text-amber-300 ${styles.shake}`} />
                    {t('footer.links.donate')}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            {canRepeat && (
              <>
                <Tooltip content={<Kbd isOnColor>{t('result.space')}</Kbd>}>
                  <Button variant="outline" size="lg" type="button" onClick={repeat}>
                    {t('result.repeat')}
                  </Button>
                </Tooltip>
                {canDictate && (
                  <Tooltip content={<Shortcut keys="Shift + Enter" isOnColor />}>
                    <Button variant="outline" size="lg" type="button" onClick={dictate}>
                      {t('result.dictation')}
                    </Button>
                  </Tooltip>
                )}
              </>
            )}
            {canPracticeMissed && (
              <Button variant="outline" size="lg" className="gap-2" type="button" onClick={practiceMissed}>
                {t('missedPractice.start', { total: missedWords.length })}
                <Kbd>R</Kbd>
              </Button>
            )}
            {isDailyReview && !!reviewResult?.moreCount && (
              <MoreReviewButton total={reviewResult.moreCount} className={buttonVariants({ variant: 'outline', size: 'lg' })} />
            )}
            {isReviewMode && <ReviewMoreButton className={buttonVariants({ variant: 'outline', size: 'lg' })} />}
            {isReviewMode ? (
              <Button size="lg" className="gap-2" type="button" onClick={goNext} aria-label={t('result.others')}>
                {t('result.others')}
                <Kbd isOnColor>Enter</Kbd>
              </Button>
            ) : isDailyReview && previous ? (
              <Button size="lg" className="gap-2" type="button" onClick={goNext}>
                <span className="max-w-[16rem] truncate">{t('dailyReview.continue', { name: previous.name })}</span>
                <Kbd isOnColor>Enter</Kbd>
              </Button>
            ) : isLastChapter && listPage ? (
              <Button size="lg" className="gap-2" type="button" onClick={goNext} aria-label={t(listPage.back)}>
                {t(listPage.back)}
                <Kbd isOnColor>Enter</Kbd>
              </Button>
            ) : isLastChapter ? (
              <Button size="lg" className="gap-2" type="button" onClick={goNext} aria-label={t('result.otherDictionary')}>
                {t('result.otherDictionary')}
                <Kbd isOnColor>Enter</Kbd>
              </Button>
            ) : (
              <Button size="lg" className="gap-2" type="button" onClick={goNext} aria-label={t('result.next')}>
                {t('result.next')}
                <Kbd isOnColor>Enter</Kbd>
              </Button>
            )}
          </div>
          {isAutoReviewTipOn ? <AutoReviewTip /> : <BackupReminder />}
        </section>
      </div>
    </div>
  )
}

export default ResultScreen
