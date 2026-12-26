import { useResults } from '../../hooks/useResults'
import { beginIgnoringRepeatSpace } from '../../repeatSpace'
import ShareButton from '../ShareButton'
import BackupReminder from './BackupReminder'
import MoreReviewButton from './MoreReviewButton'
import RemarkRing from './RemarkRing'
import ReviewMoreButton from './ReviewMoreButton'
import WordChip from './WordChip'
import styles from './index.module.css'
import { donationDialogAtom } from '@/components/Donation'
import Tooltip from '@/components/Tooltip'
import { FOCUS_RING, ICON_BUTTON, OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import { getDictionaryName } from '@/i18n/dictionary'
import { formatDuration, getChapterName, recordOpenInfoPanelAction } from '@/utils'
import { isDialogOpen } from '@/utils/hotkeys'
import { Transition } from '@headlessui/react'
import { useSetAtom } from 'jotai'
import { useEffect, useRef } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import IconDonationHouse from '~icons/my-icons/donation-house'
import IconDownload from '~icons/tabler/download'
import IconX from '~icons/tabler/x'

/** Space and R do nothing for this long after the results appear, in milliseconds. */
const GRACE_TIME = 600

/** An icon button on the coloured strip under the words. */
const STRIP_BUTTON = `flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-gray-600 transition-colors hover:bg-white/60 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-gray-100 ${FOCUS_RING}`

/** The buttons below the results are larger than the ones in the settings. */
const LARGE = '!h-10 !px-5 !text-[15px]'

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
  const shownAtRef = useRef(Date.now())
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
    practicedCount,
    wrongWords,
    missedWords,
    listedWords,
    SummaryIcon,
    summary,
    canRepeat,
    canPracticeMissed,
    exportWords,
    repeat,
    dictate,
    practiceMissed,
    goNext,
    exit,
  } = useResults()

  useHotkeys(
    'enter',
    () => {
      goNext()
    },
    { preventDefault: true, ignoreEventWhen: isDialogOpen },
  )

  useHotkeys('esc', (event) => {
    // A dialog above the results closes itself on the same key.
    if (!event.defaultPrevented && !isDialogOpen()) exit()
  })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      // A Chinese input method that is still on hides the letter.
      const isR = event.key.toLowerCase() === 'r' || (event.key === 'Process' && event.code === 'KeyR')
      if (isR && canPracticeMissed && !isDialogOpen()) {
        event.preventDefault()
        event.stopImmediatePropagation()
        // The end of a word that was typed on is not a choice.
        if (Date.now() - shownAtRef.current < GRACE_TIME) return
        ignoreUntilKeyUp(event.code)
        practiceMissed()
        return
      }
      if (event.key !== ' ' && event.code !== 'Space') return
      if (isDialogOpen()) return

      // Capture runs before Firefox chooses a new focus target for this key.
      event.preventDefault()
      event.stopImmediatePropagation()
      // A Space meant for the last word must not throw the results away.
      if (Date.now() - shownAtRef.current < GRACE_TIME) return
      beginIgnoringRepeatSpace()
      void repeat()
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [canPracticeMissed, practiceMissed, repeat])

  useHotkeys(
    'shift+enter',
    () => {
      dictate()
    },
    { preventDefault: true, ignoreEventWhen: isDialogOpen },
  )

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto">
      <div className="fixed inset-0 bg-indigo-50/80 backdrop-blur-[2px] animate-in fade-in duration-200 dark:bg-gray-900/80"></div>
      <Transition
        show={true}
        appear
        enter="ease-out duration-200"
        enterFrom="opacity-0 motion-safe:scale-[0.98]"
        enterTo="opacity-100 scale-100"
      >
        <div className="relative flex min-h-screen items-center justify-center p-4">
          <section
            aria-label={t('result.label')}
            className="relative w-full max-w-4xl rounded-3xl bg-white px-9 pb-9 pt-8 text-gray-900 shadow-2xl shadow-indigo-200/60 dark:bg-gray-800 dark:text-gray-100 dark:shadow-black/40 [&:has([data-backup-line])]:[--line-below:3.5rem]"
          >
            <button
              type="button"
              className={`absolute right-5 top-5 ${ICON_BUTTON}`}
              onClick={exit}
              aria-label={t('common.close')}
              title={isDailyReview ? t('common.close') : t(isReviewMode ? 'result.exitReview' : 'result.closeHint')}
            >
              <IconX className="h-5 w-5" />
            </button>

            <h2 className="px-10 text-center text-[22px] leading-8 [text-wrap:balance]">
              {getDictionaryName(currentDictInfo)}{' '}
              {isReviewMode ? t('header.reviewMode') : !isDailyReview && getChapterName(currentDictInfo, currentChapter)}
              {isMissedPractice && ` · ${t('missedPractice.title')}`}
            </h2>
            {isDailyReview && (
              // The line keeps its height until the numbers are known.
              <p className="mt-1 h-5 text-center text-sm text-gray-500 dark:text-gray-400">
                {reviewResult && t('dailyReview.today', { total: reviewResult.todayCount, days: reviewResult.streak })}
              </p>
            )}

            {/* In a low window the words and the rings shrink, so that the buttons and the line about the backup below stay in view. */}
            <div className="mt-7 flex gap-3 [--panel-height:clamp(15.5rem,calc(100vh-14.5rem-var(--line-below,0rem)),23rem)]">
              <dl className="flex shrink-0 flex-col justify-between gap-3">
                <RemarkRing
                  value={practicedCount === 0 ? '–' : `${state.timerData.accuracy}%`}
                  name={t('result.accuracy')}
                  percentage={practicedCount === 0 ? 0 : state.timerData.accuracy}
                />
                <RemarkRing value={formatDuration(state.timerData.time)} name={t('result.time')} />
                <RemarkRing value={`${state.timerData.wpm}`} name="WPM" />
              </dl>

              <div className="ml-4 flex h-[--panel-height] min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-indigo-50 dark:bg-gray-700/50">
                {listedWords.length > 0 ? (
                  <ul className="customized-scrollbar flex min-h-0 flex-1 flex-wrap content-start gap-3 overflow-y-auto p-6">
                    {listedWords.map(({ word, wrongCount, isPeeked }, index) => (
                      <WordChip key={`${index}-${word.name}`} word={word} wrongCount={wrongCount} isPeeked={isPeeked} index={index} />
                    ))}
                  </ul>
                ) : (
                  <div className="flex flex-1 items-center justify-center">
                    <SummaryIcon className={`h-24 w-24 text-indigo-200 dark:text-indigo-400/40 ${styles.chip}`} />
                  </div>
                )}
                <div className="flex min-h-[3rem] shrink-0 items-center gap-3 bg-indigo-200 py-2 pl-5 pr-2.5 text-[15px] font-medium text-gray-700 dark:bg-indigo-500/30 dark:text-gray-100">
                  <p className="flex min-w-0 flex-1 items-center gap-2">
                    <SummaryIcon className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-300" />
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
                      className={`ml-1 flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white pl-2.5 pr-3 text-sm font-medium text-gray-800 shadow-sm transition-colors hover:text-amber-600 dark:bg-amber-400/10 dark:text-amber-100 dark:shadow-none dark:ring-1 dark:ring-inset dark:ring-amber-300/40 dark:hover:bg-amber-400/20 dark:hover:text-amber-50 ${FOCUS_RING}`}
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
                  <Tooltip content={t('result.space')}>
                    <button className={`${OUTLINE_BUTTON} ${LARGE}`} type="button" onClick={repeat}>
                      {t('result.repeat')}
                    </button>
                  </Tooltip>
                  <Tooltip content="Shift + Enter">
                    <button className={`${OUTLINE_BUTTON} ${LARGE}`} type="button" onClick={dictate}>
                      {t('result.dictation')}
                    </button>
                  </Tooltip>
                </>
              )}
              {canPracticeMissed && (
                <button className={`gap-2 ${OUTLINE_BUTTON} ${LARGE}`} type="button" onClick={practiceMissed}>
                  {t('missedPractice.start', { total: missedWords.length })}
                  <kbd className="font-sans text-xs font-normal opacity-60">R</kbd>
                </button>
              )}
              {isDailyReview && !!reviewResult?.moreCount && (
                <MoreReviewButton total={reviewResult.moreCount} className={`${OUTLINE_BUTTON} ${LARGE}`} />
              )}
              {isReviewMode && <ReviewMoreButton className={`${OUTLINE_BUTTON} ${LARGE}`} />}
              {isReviewMode ? (
                <button
                  className={`gap-2 ${PRIMARY_BUTTON} ${LARGE}`}
                  type="button"
                  onClick={goNext}
                  aria-label={t('result.others')}
                >
                  {t('result.others')}
                  <kbd className="font-sans text-xs font-normal opacity-75">Enter</kbd>
                </button>
              ) : isDailyReview && previous ? (
                <button className={`gap-2 ${PRIMARY_BUTTON} ${LARGE}`} type="button" onClick={goNext}>
                  <span className="max-w-[16rem] truncate">{t('dailyReview.continue', { name: previous.name })}</span>
                  <kbd className="font-sans text-xs font-normal opacity-75">Enter</kbd>
                </button>
              ) : isLastChapter && listPage ? (
                <button
                  className={`gap-2 ${PRIMARY_BUTTON} ${LARGE}`}
                  type="button"
                  onClick={goNext}
                  aria-label={t(listPage.back)}
                >
                  {t(listPage.back)}
                  <kbd className="font-sans text-xs font-normal opacity-75">Enter</kbd>
                </button>
              ) : isLastChapter ? (
                <button
                  className={`gap-2 ${PRIMARY_BUTTON} ${LARGE}`}
                  type="button"
                  onClick={goNext}
                  aria-label={t('result.otherDictionary')}
                >
                  {t('result.otherDictionary')}
                  <kbd className="font-sans text-xs font-normal opacity-75">Enter</kbd>
                </button>
              ) : (
                <button
                  className={`gap-2 ${PRIMARY_BUTTON} ${LARGE}`}
                  type="button"
                  onClick={goNext}
                  aria-label={t('result.next')}
                >
                  {t('result.next')}
                  <kbd className="font-sans text-xs font-normal opacity-75">Enter</kbd>
                </button>
              )}
            </div>
            <BackupReminder />
          </section>
        </div>
      </Transition>
    </div>
  )
}

export default ResultScreen
