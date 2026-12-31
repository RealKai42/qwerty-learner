import { useReviewResult, useReviewSummary } from '../components/ResultScreen/useReviewResult'
import { TypingContext, TypingStateActionType } from '../store'
import { useChapterReviewSummary } from './useChapterReviewSummary'
import { useIsSkippingKnown } from './useIsSkippingKnown'
import { useMissedPractice } from './useMissedPractice'
import { useRepeatChapter } from './useRepeatChapter'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { useListPractice } from '@/hooks/useListPractice'
import { getDictionaryName } from '@/i18n/dictionary'
import {
  activeDictationConfigAtom,
  currentChapterAtom,
  currentDictIdAtom,
  currentDictInfoAtom,
  isListeningAtom,
  isReviewModeAtom,
  isReviewingListAtom,
  randomConfigAtom,
  reviewModeInfoAtom,
  wordDictationConfigAtom,
} from '@/store'
import { DAILY_REVIEW_ID, ERROR_BOOK_ID, WORD_BOOK_ID } from '@/store/wordBookAtom'
import { getChapterName } from '@/utils'
import { getArticleUrl } from '@/utils/articleUrl'
import { useChapterText } from '@/utils/chapterTexts'
import { isKnownWord } from '@/utils/db/known-words'
import { recordChapterText, recordMissedPracticeAction } from '@/utils/mixpanel'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useCallback, useContext, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import IconFire from '~icons/heroicons/fire-solid'
import IconSkip from '~icons/heroicons/forward-solid'
import IconThumbUp from '~icons/heroicons/hand-thumb-up-solid'
import IconHeart from '~icons/heroicons/heart-solid'

/** The page and the button text to go back to a list after its last chapter. */
const LIST_PAGES: Record<string, { path: string; back: string } | undefined> = {
  [WORD_BOOK_ID]: { path: '/word-book', back: 'wordBook.back' },
  [ERROR_BOOK_ID]: { path: '/error-book', back: 'errorBook.back' },
}

/** What a finished chapter comes to, and the ways to go on from it. The computer and the phone show it in their own way. */
export function useResults() {
  const { t } = useTranslation()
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
  const randomConfig = useAtomValue(randomConfigAtom)
  const isListening = useAtomValue(isListeningAtom)
  const isReviewingList = useAtomValue(isReviewingListAtom)
  const [{ isOpen: isDictation }, setIsDictation] = useAtom(activeDictationConfigAtom)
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
    missedSummary = t(isListening ? 'listening.allRight' : isMissedDictation ? 'missedPractice.allRight' : 'missedPractice.allTyped', {
      total: wordsToLearn.length,
    })
  } else if (wrongWords.length === 0 && missedWords.length > 0) {
    missedSummary = t('missedPractice.peeked', { total: missedWords.length })
  }

  const canRepeat = isChapter && !isMissedPractice
  /** Not when the same words come from memory anyway. */
  const canDictate = canRepeat && !(isReviewingList && isDictation && !isListening)
  /** The text that uses the words of this chapter, once they were typed. It is there after the missed words as well. */
  const textOfChapter = useChapterText(currentDictInfo.id, currentChapter)
  const chapterText = isChapter && practicedCount > 0 ? textOfChapter : undefined
  const typeChapterText = useCallback(() => {
    if (!chapterText) return
    recordChapterText('open')
    navigate(getArticleUrl(chapterText.articleId))
  }, [chapterText, navigate])
  const canPracticeMissed = missedWords.length > 0
  const repeatChapter = useRepeatChapter()
  const chapterReview = useChapterReviewSummary(state.review, state.isSavingRecord, listedWords)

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

    // The mistakes have a switch of their own, which the user finds on the next time too.
    if (isReviewingList) setIsDictation(true)
    else setWordDictationConfig((old) => ({ ...old, isOpen: true, openBy: 'auto' }))
    repeatChapter(randomConfig.isOpen)
  }, [canRepeat, isReviewingList, setIsDictation, setWordDictationConfig, repeatChapter, randomConfig.isOpen])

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

  return {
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
    summary: missedSummary || reviewSummary || summary,
    canRepeat,
    canDictate,
    canPracticeMissed,
    chapterText,
    typeChapterText,
    exportWords,
    repeat: repeatButtonHandler,
    dictate: dictationButtonHandler,
    practiceMissed,
    goNext: isReviewMode ? onNavigateToGallery : nextButtonHandler,
    exit: exitButtonHandler,
  }
}
