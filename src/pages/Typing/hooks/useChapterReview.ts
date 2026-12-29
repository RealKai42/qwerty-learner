import { noteReviewStart } from '../reviewStart'
import type { TypingDispatch } from '../store'
import { TypingStateActionType } from '../store'
import type { TypingState } from '../store/type'
import { chapterReviewAtom, currentDictInfoAtom, missedPracticeAtom } from '@/store'
import { canAutoReviewAtom, chooseAutoReviewAtom, isAutoReviewAtom } from '@/store/autoReviewAtom'
import type { PracticeWord } from '@/store/wordBookAtom'
import type { WordWithIndex } from '@/typings'
import { chooseReviewWords, isRecalled, loadEarlierWords } from '@/utils/chapterReview'
import { recordChapterReview } from '@/utils/mixpanel'
import { useAtomValue, useSetAtom } from 'jotai'
import { useEffect, useLayoutEffect, useRef } from 'react'

/** The practice comes first: its word is there by then, and its pronunciation has begun. In milliseconds. */
const LOAD_DELAY = 500

/**
 * After the last word of a chapter, goes on with words from earlier, and shows the results after them. Returns whether they
 * come next, and the chapter is not to be shown as finished.
 */
export function useChapterReview(state: TypingState, dispatch: TypingDispatch, chapterWords: WordWithIndex[]): boolean {
  const { id: dict, language, languageCategory } = useAtomValue(currentDictInfoAtom)
  const isAutoReview = useAtomValue(isAutoReviewAtom)
  const canAutoReview = useAtomValue(canAutoReviewAtom)
  const isMissedPractice = useAtomValue(missedPracticeAtom) !== null
  const setChapterReview = useSetAtom(chapterReviewAtom)
  const chooseAutoReview = useSetAtom(chooseAutoReviewAtom)
  const { practiceId, isFinished, reviewedChapter, review } = state
  const isReviewing = reviewedChapter !== undefined
  const isOn = isAutoReview && canAutoReview && !isMissedPractice

  useEffect(() => {
    chooseAutoReview().catch((error) => console.error('读取练习记录时出错：', error))
  }, [chooseAutoReview])

  // Ready before the end of the chapter, so that nobody waits there. When it is not, only the missed words come.
  const earlierRef = useRef<{ practiceId: number; words: PracticeWord[] }>()
  const isLoadable = isOn && !isFinished && !isReviewing && chapterWords.length > 0
  useEffect(() => {
    if (!isLoadable) return
    let isStale = false
    const timer = window.setTimeout(() => {
      loadEarlierWords(language, chapterWords)
        .then((words) => {
          if (!isStale) earlierRef.current = { practiceId, words }
        })
        .catch((error) => console.error('读取要复习的词时出错：', error))
    }, LOAD_DELAY)
    return () => {
      isStale = true
      window.clearTimeout(timer)
    }
  }, [isLoadable, practiceId, language, chapterWords])

  // Chosen once for each end of a chapter. Words that load while the results are on show must not take their place.
  const nextRef = useRef<ReturnType<typeof chooseReviewWords>>()
  if (!isFinished) nextRef.current = undefined
  else if (!nextRef.current) {
    const { words, userInputLogs, correctCount } = state.chapterData
    const earlier = earlierRef.current?.practiceId === practiceId ? earlierRef.current.words : []
    // Someone who only looked through the chapter has not asked for more words.
    nextRef.current =
      isOn && correctCount > 0
        ? chooseReviewWords({ words, userInputLogs, dict: { dict, language, languageCategory } }, earlier)
        : { words: [], earlierCount: 0 }
  }
  const next = nextRef.current
  const isReviewNext = isFinished && !review && !!next && next.words.length > 0

  // Both at once. In between, a word would belong to the wrong practice.
  useLayoutEffect(() => {
    if (!isReviewNext || !next) return
    noteReviewStart()
    setChapterReview({ isDictation: true, isTransVisible: true, ...next, chapterWords: state.chapterData.words })
    dispatch({ type: TypingStateActionType.START_REVIEW, words: next.words })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReviewNext])

  useLayoutEffect(() => {
    if (!isReviewing) return
    return () => setChapterReview(null)
  }, [isReviewing, setChapterReview])

  // Turned off in the middle, it is over at once.
  useLayoutEffect(() => {
    if (isReviewing && !isAutoReview) dispatch({ type: TypingStateActionType.END_REVIEW })
  }, [isReviewing, isAutoReview, dispatch])

  useEffect(() => {
    if (!review) return
    const typed = review.userInputLogs.filter((log) => log.isFinished)
    recordChapterReview({
      total: review.words.length,
      typed: typed.length,
      recalled: typed.filter((log) => isRecalled(log, language)).length,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [review])

  return isReviewNext
}
