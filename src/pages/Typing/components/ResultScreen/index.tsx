import { useIsSkippingKnown } from '../../hooks/useIsSkippingKnown'
import { useMissedPractice } from '../../hooks/useMissedPractice'
import { useRepeatChapter } from '../../hooks/useRepeatChapter'
import { beginIgnoringRepeatSpace } from '../../repeatSpace'
import { TypingContext, TypingStateActionType } from '../../store'
import ShareButton from '../ShareButton'
import BackupReminder from './BackupReminder'
import MoreReviewButton from './MoreReviewButton'
import RemarkRing from './RemarkRing'
import ReviewMoreButton from './ReviewMoreButton'
import WordChip from './WordChip'
import styles from './index.module.css'
import { useReviewResult, useReviewSummary } from './useReviewResult'
import { donationDialogAtom } from '@/components/Donation'
import Tooltip from '@/components/Tooltip'
import { FOCUS_RING, ICON_BUTTON, OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { useListPractice } from '@/hooks/useListPractice'
import { getDictionaryName } from '@/i18n/dictionary'
import {
  currentChapterAtom,
  currentDictIdAtom,
  currentDictInfoAtom,
  isReviewModeAtom,
  randomConfigAtom,
  reviewModeInfoAtom,
  wordDictationConfigAtom,
} from '@/store'
import { DAILY_REVIEW_ID, ERROR_BOOK_ID, WORD_BOOK_ID } from '@/store/wordBookAtom'
import { formatDuration, getChapterName, recordOpenInfoPanelAction } from '@/utils'
import { isKnownWord } from '@/utils/db/known-words'
import { isDialogOpen } from '@/utils/hotkeys'
import { recordMissedPracticeAction } from '@/utils/mixpanel'
import { Transition } from '@headlessui/react'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useCallback, useContext, useEffect, useMemo, useRef } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import IconFire from '~icons/heroicons/fire-solid'
import IconSkip from '~icons/heroicons/forward-solid'
import IconThumbUp from '~icons/heroicons/hand-thumb-up-solid'
import IconHeart from '~icons/heroicons/heart-solid'
import IconDonationHouse from '~icons/my-icons/donation-house'
import IconDownload from '~icons/tabler/download'
import IconX from '~icons/tabler/x'

/** Space and R do nothing for this long after the results appear, in milliseconds. */
const GRACE_TIME = 600

/** An icon button on the coloured strip under the words. */
const STRIP_BUTTON = `flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-gray-600 transition-colors hover:bg-white/60 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-gray-100 ${FOCUS_RING}`

/** The page and the button text to go back to a list after its last chapter. */
const LIST_PAGES: Record<string, { path: string; back: string } | undefined> = {
  [WORD_BOOK_ID]: { path: '/word-book', back: 'wordBook.back' },
  [ERROR_BOOK_ID]: { path: '/error-book', back: 'errorBook.back' },
}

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
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state, dispatch } = useContext(TypingContext)!

  const setWordDictationConfig = useSetAtom(wordDictationConfigAtom)
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const listPage = LIST_PAGES[currentDictInfo.id]
  const isDailyReview = currentDictInfo.id === DAILY_REVIEW_ID
  const reviewResult = useReviewResult()
  const reviewSummary = useReviewSummary(reviewResult)
  const { previous, goBack } = useListPractice()
  const [currentChapter, setCurrentChapter] = useAtom(currentChapterAtom)
  const setDonationDialog = useSetAtom(donationDialogAtom)
  const randomConfig = useAtomValue(randomConfigAtom)
  const navigate = useNavigate()
  const nextPageState = useNextPageState()

  const [{ returnTo }, setReviewModeInfo] = useAtom(reviewModeInfoAtom)
  const setCurrentDictId = useSetAtom(currentDictIdAtom)
  const isReviewMode = useAtomValue(isReviewModeAtom)

  useEffect(() => {
    // tick a zero timer to calc the stats
    dispatch({ type: TypingStateActionType.TICK_TIMER, addTime: 0 })
  }, [dispatch])

  const exportWords = useCallback(() => {
    const { words, userInputLogs } = state.chapterData
    const exportData = userInputLogs.map((log) => {
      const word = words[log.index]
      const wordName = word.name
      return {
        ...word,
        trans: word.trans.join(';'),
        correctCount: log.correctCount,
        wrongCount: log.wrongCount,
        wrongLetters: Object.entries(log.LetterMistakes)
          .map(([key, mistakes]) => `${wordName[Number(key)]}:${mistakes.length}`)
          .join(';'),
      }
    })

    import('xlsx')
      .then(({ utils, writeFileXLSX }) => {
        const ws = utils.json_to_sheet(exportData)
        const wb = utils.book_new()
        utils.book_append_sheet(wb, ws, 'Data')
        writeFileXLSX(wb, `${getDictionaryName(currentDictInfo)} ${getChapterName(currentDictInfo, currentChapter)}.xlsx`)
      })
      .catch(() => {
        console.log('写入 xlsx 模块导入失败')
      })
  }, [currentChapter, currentDictInfo, state.chapterData])

  const wrongWords = useMemo(() => {
    return state.chapterData.userInputLogs
      .filter((log) => log.wrongCount > 0)
      .map((log) => ({ word: state.chapterData.words[log.index], wrongCount: log.wrongCount, isPeeked: log.isPeeked }))
      .filter(({ word }) => word !== undefined)
      .sort((a, b) => b.wrongCount - a.wrongCount)
  }, [state.chapterData.userInputLogs, state.chapterData.words])

  // Repeated at once, a review says nothing about how well the words are remembered.
  const isChapter = !isReviewMode && !isDailyReview
  const { isMissedPractice, isDictation: isMissedDictation, start: startMissedPractice, leave: leaveMissedPractice } = useMissedPractice()
  const isSkippingKnown = useIsSkippingKnown()
  /** The words that the user may still want to learn. The ones that became known in this practice are done. */
  const wordsToLearn = useMemo(() => {
    const { words, userInputLogs } = state.chapterData
    return userInputLogs
      .map((log) => ({ ...log, word: words[log.index] }))
      .filter(({ word }) => word !== undefined && !(isSkippingKnown && isKnownWord(word, currentDictInfo.language)))
  }, [currentDictInfo.language, isSkippingKnown, state.chapterData])
  /**
   * The words with a mistake, and the ones that needed a look at the answer. A word that was skipped in the chapter needs
   * no practice, but one that was missed before stays until it is typed.
   */
  const missedWords = useMemo(() => {
    if (!isChapter) return []
    return wordsToLearn
      .filter(({ wrongCount, isPeeked, isFinished }) => wrongCount > 0 || isPeeked || (isMissedPractice && !isFinished))
      .sort((a, b) => b.wrongCount - a.wrongCount)
  }, [isChapter, isMissedPractice, wordsToLearn])
  const listedWords = [...wrongWords, ...missedWords.filter(({ wrongCount }) => wrongCount === 0)]

  const isLastChapter = useMemo(() => {
    return currentChapter >= currentDictInfo.chapterCount - 1
  }, [currentChapter, currentDictInfo])

  const wordCount = state.chapterData.words.length
  const practicedCount = state.chapterData.userInputLogs.filter((log) => log.correctCount > 0 || log.wrongCount > 0).length
  // After a refresh, the words from before it are neither right nor wrong here.
  const isPartial = state.isMissingStats && practicedCount < wordCount
  const countedWords = isPartial ? practicedCount : wordCount
  const correctRate = countedWords === 0 ? 1 : (countedWords - wrongWords.length) / countedWords
  const [SummaryIcon, summary] =
    practicedCount === 0
      ? [IconSkip, t(isPartial ? 'result.allSkippedAfterResume' : 'result.allSkipped')]
      : practicedCount < wordCount && wrongWords.length === 0
      ? [IconHeart, t(isPartial ? 'result.noMistakesAfterResume' : 'result.noMistakes', { total: practicedCount })]
      : wrongWords.length === 0
      ? [IconHeart, t('result.allCorrect')]
      : correctRate >= 0.85
      ? [IconHeart, t('result.onlyWrong', { total: wrongWords.length })]
      : correctRate >= 0.7
      ? [IconThumbUp, t('result.someMistakes')]
      : [IconFire, t('result.manyMistakes')]

  let missedSummary = ''
  if (isMissedPractice && missedWords.length > 0) {
    missedSummary = t('missedPractice.left', { right: wordsToLearn.length - missedWords.length, total: missedWords.length })
  } else if (isMissedPractice && wordsToLearn.length > 0) {
    missedSummary = t(isMissedDictation ? 'missedPractice.allRight' : 'missedPractice.allTyped', { total: wordsToLearn.length })
  } else if (wrongWords.length === 0 && missedWords.length > 0) {
    missedSummary = t('missedPractice.peeked', { total: missedWords.length })
  }

  const canRepeat = isChapter && !isMissedPractice
  const canPracticeMissed = missedWords.length > 0
  const repeatChapter = useRepeatChapter()

  /** Dictation from the results is for one chapter only. */
  const closeAutoDictation = useCallback(() => {
    setWordDictationConfig((old) => (old.isOpen && old.openBy === 'auto' ? { ...old, isOpen: false } : old))
  }, [setWordDictationConfig])

  const repeatButtonHandler = useCallback(async () => {
    if (!canRepeat) {
      return
    }

    closeAutoDictation()
    repeatChapter(randomConfig.isOpen)
  }, [canRepeat, closeAutoDictation, repeatChapter, randomConfig.isOpen])

  const dictationButtonHandler = useCallback(async () => {
    if (!canRepeat) {
      return
    }

    setWordDictationConfig((old) => ({ ...old, isOpen: true, openBy: 'auto' }))
    repeatChapter(randomConfig.isOpen)
  }, [canRepeat, setWordDictationConfig, repeatChapter, randomConfig.isOpen])

  const practiceMissed = useCallback(() => {
    if (!canPracticeMissed) return
    closeAutoDictation()
    recordMissedPracticeAction(missedWords.length)
    startMissedPractice(missedWords.map(({ word }) => word))
  }, [canPracticeMissed, closeAutoDictation, missedWords, startMissedPractice])

  const nextButtonHandler = useCallback(() => {
    if (isReviewMode) {
      return
    }

    closeAutoDictation()
    if (!isLastChapter) {
      setCurrentChapter((old) => old + 1)
      dispatch({ type: TypingStateActionType.NEXT_CHAPTER })
    } else if (isDailyReview && previous) {
      goBack()
    } else if (listPage) {
      // The list is done. Its page offers to start it again, not to go on.
      setCurrentChapter(0)
      navigate(listPage.path, { state: nextPageState })
    } else {
      navigate('/gallery', { state: nextPageState })
    }
  }, [
    dispatch,
    goBack,
    isDailyReview,
    isLastChapter,
    isReviewMode,
    listPage,
    navigate,
    nextPageState,
    previous,
    setCurrentChapter,
    closeAutoDictation,
  ])

  const leaveReview = useCallback(() => {
    if (returnTo) setCurrentDictId(returnTo.dictId)
    setCurrentChapter(Math.max(returnTo?.chapter ?? 0, 0))
    setReviewModeInfo((old) => ({ ...old, isReviewMode: false, returnTo: undefined }))
  }, [returnTo, setCurrentChapter, setCurrentDictId, setReviewModeInfo])

  const exitButtonHandler = useCallback(() => {
    if (isReviewMode) {
      leaveReview()
    } else if (isDailyReview && previous) {
      goBack()
    } else {
      closeAutoDictation()
      if (isMissedPractice) leaveMissedPractice()
      else repeatChapter(false)
      // Closing is not a start: the time begins with the first key.
      dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
    }
  }, [
    closeAutoDictation,
    dispatch,
    goBack,
    isDailyReview,
    isReviewMode,
    leaveReview,
    isMissedPractice,
    leaveMissedPractice,
    previous,
    repeatChapter,
  ])

  const onNavigateToGallery = useCallback(() => {
    leaveReview()
    navigate('/gallery', { state: nextPageState })
  }, [leaveReview, navigate, nextPageState])

  useHotkeys(
    'enter',
    () => {
      isReviewMode ? onNavigateToGallery() : nextButtonHandler()
    },
    { preventDefault: true, ignoreEventWhen: isDialogOpen },
  )

  useHotkeys('esc', (event) => {
    // A dialog above the results closes itself on the same key.
    if (!event.defaultPrevented && !isDialogOpen()) exitButtonHandler()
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
      void repeatButtonHandler()
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [canPracticeMissed, practiceMissed, repeatButtonHandler])

  useHotkeys(
    'shift+enter',
    () => {
      dictationButtonHandler()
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
              onClick={exitButtonHandler}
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
                      {missedSummary || reviewSummary || summary}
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
                    <button className={`${OUTLINE_BUTTON} ${LARGE}`} type="button" onClick={repeatButtonHandler}>
                      {t('result.repeat')}
                    </button>
                  </Tooltip>
                  <Tooltip content="Shift + Enter">
                    <button className={`${OUTLINE_BUTTON} ${LARGE}`} type="button" onClick={dictationButtonHandler}>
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
                  onClick={onNavigateToGallery}
                  aria-label={t('result.others')}
                >
                  {t('result.others')}
                  <kbd className="font-sans text-xs font-normal opacity-75">Enter</kbd>
                </button>
              ) : isDailyReview && previous ? (
                <button className={`gap-2 ${PRIMARY_BUTTON} ${LARGE}`} type="button" onClick={nextButtonHandler}>
                  <span className="max-w-[16rem] truncate">{t('dailyReview.continue', { name: previous.name })}</span>
                  <kbd className="font-sans text-xs font-normal opacity-75">Enter</kbd>
                </button>
              ) : isLastChapter && listPage ? (
                <button
                  className={`gap-2 ${PRIMARY_BUTTON} ${LARGE}`}
                  type="button"
                  onClick={nextButtonHandler}
                  aria-label={t(listPage.back)}
                >
                  {t(listPage.back)}
                  <kbd className="font-sans text-xs font-normal opacity-75">Enter</kbd>
                </button>
              ) : isLastChapter ? (
                <button
                  className={`gap-2 ${PRIMARY_BUTTON} ${LARGE}`}
                  type="button"
                  onClick={nextButtonHandler}
                  aria-label={t('result.otherDictionary')}
                >
                  {t('result.otherDictionary')}
                  <kbd className="font-sans text-xs font-normal opacity-75">Enter</kbd>
                </button>
              ) : (
                <button
                  className={`gap-2 ${PRIMARY_BUTTON} ${LARGE}`}
                  type="button"
                  onClick={nextButtonHandler}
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
