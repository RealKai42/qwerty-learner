import { initialUserInputLog } from '../store'
import type { ChapterStats, TypingState } from '../store/type'
import { chapterProgressAtom, currentChapterAtom, currentDictIdAtom, missedPracticeAtom, reviewModeInfoAtom } from '@/store'
import { keepChapterPlace, readChapterPlace, removeChapterPlace } from '@/store/chapterPlaces'
import { finishedChapterAtom } from '@/store/dictPlaceAtom'
import { readStoredValue } from '@/store/readStoredValue'
import type { ChapterProgress, WordWithIndex } from '@/typings'
import { isCustomDictId } from '@/utils/db/custom-dict-db'
import { changeReviewRecord } from '@/utils/db/review-record'
import { getCurrentName } from '@/utils/renamedWords'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import type { MutableRefObject } from 'react'
import { useCallback, useEffect, useRef } from 'react'

/** The words in the saved order, or null when the order does not fit them. */
function toOrder(words: WordWithIndex[], order: number[]): WordWithIndex[] | null {
  const isValid = new Set(order).size === order.length && order.every((i) => i in words)
  return isValid ? order.map((i) => words[i]) : null
}

type SavedChapter = {
  /** The words in their saved order. */
  words: WordWithIndex[]
  /** The word to continue from. */
  index: number
  stats?: ChapterStats
  /** The user has added or removed words since. */
  isChanged?: boolean
}

/**
 * The saved progress in a chapter of the user's own dictionary, which may have other words by now. The removed ones
 * are left out, and the new ones come last.
 */
function toChangedChapter(progress: ChapterProgress, chapterWords: WordWithIndex[], words: WordWithIndex[]): SavedChapter | null {
  const { dictId, order, index, stats } = progress
  if (!Array.isArray(progress.names)) return null
  const names = progress.names.map((name) => getCurrentName(dictId, name))
  const wordOf = new Map(chapterWords.map((word) => [word.name, word]))
  // The places in the saved order whose words are still there.
  const kept = order.flatMap((i, place) => {
    const word = wordOf.get(names[i])
    return word ? [{ word, place }] : []
  })
  const oldNames = new Set(names)
  const added = words.filter(({ name }) => !oldNames.has(name))
  const newWords = [...kept.map(({ word }) => word), ...added]
  if (new Set(newWords).size !== newWords.length) return null

  // When only the words after this one were removed, the last one is typed again, and the chapter can be finished.
  const newIndex = Math.min(kept.filter(({ place }) => place < index).length, newWords.length - 1)
  if (newIndex <= 0) return null

  const logs = stats?.userInputLogs.length === order.length ? stats.userInputLogs : undefined
  return {
    words: newWords,
    index: newIndex,
    // What was typed of the removed words still counts, as the time does.
    stats: stats &&
      logs && {
        ...stats,
        userInputLogs: newWords.map((_, i) => ({
          ...structuredClone(i < kept.length ? logs[kept[i].place] : initialUserInputLog),
          index: i,
        })),
      },
    isChanged: true,
  }
}

/**
 * Remember the word the user stopped at, so that a refresh continues the chapter.
 * The order of the words is saved too, because a shuffled chapter would come back in another order,
 * and a chapter without the known words would come back without the ones marked since.
 */
export function useChapterProgress(
  words: WordWithIndex[],
  chapterWords: WordWithIndex[],
  state: TypingState,
  /** Set when the chapter is about to be set up as another tab has just saved it. */
  isFollowingRef: MutableRefObject<boolean>,
) {
  const dictId = useAtomValue(currentDictIdAtom)
  const chapter = useAtomValue(currentChapterAtom)
  const { isReviewMode, reviewRecord } = useAtomValue(reviewModeInfoAtom)
  const [, setProgress] = useAtom(chapterProgressAtom)
  const setFinished = useSetAtom(finishedChapterAtom)
  /** Whether this page has shown the results. Another tab can still show them. */
  const hasFinishedRef = useRef(false)
  // The words after a chapter are not a part of it, and a refresh does not come back to them.
  const isExtraPractice = useAtomValue(missedPracticeAtom) !== null || state.reviewedChapter !== undefined

  const { index, words: practiceWords, wordCount, correctCount, wrongCount, userInputLogs, wordRecordIds } = state.chapterData
  const { isFinished, isPhone } = state

  useEffect(() => {
    // The other tab has saved this place itself. By now it can have a later one, or have finished the chapter.
    if (isFollowingRef.current) {
      isFollowingRef.current = false
      return
    }
    // Right after a switch, the state still holds the words of the previous chapter.
    // The chapter itself is done, and a refresh must not come back to a chapter of the missed words only.
    if (isReviewMode || isExtraPractice || !chapterWords.includes(practiceWords[0])) return

    keepChapterPlace({ dictId, chapter })
    if (index > 0 && !isFinished) {
      setProgress({
        dictId,
        chapter,
        index,
        order: practiceWords.map((word) => word.index),
        chapterLength: chapterWords.length,
        ...(isCustomDictId(dictId) && { names: chapterWords.map(({ name }) => name) }),
        stats: {
          wordCount,
          correctCount,
          wrongCount,
          userInputLogs,
          wordRecordIds,
          time: state.timerData.time,
          ...(isPhone && { isPhone }),
        },
      })
    } else {
      setProgress((old) => (old?.dictId === dictId && old.chapter === chapter ? null : old))
      removeChapterPlace({ dictId, chapter }, isFinished)
    }

    if (isFinished) setFinished({ dictId, chapter })
    // The user goes on typing it, or starts it over. Only to look at its first word is neither.
    else
      setFinished((old) => (old && (index > 0 || hasFinishedRef.current || old.dictId !== dictId || old.chapter !== chapter) ? null : old))
    hasFinishedRef.current = isFinished
    // The counts and the time are saved with the next word or mistake, not on every key and tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, practiceWords, isFinished, wrongCount, wordRecordIds])

  const setReviewModeInfo = useSetAtom(reviewModeInfoAtom)
  useEffect(() => {
    if (!isReviewMode || !chapterWords.includes(practiceWords[0])) return
    // A shuffled review would come back in another order, and the index would lead to another word.
    const order = practiceWords.map((word) => word.index)
    setReviewModeInfo((old) => {
      const record = old.reviewRecord
      if (!record) return old
      if (isFinished) return record.isFinished ? old : { ...old, reviewRecord: changeReviewRecord(record, { index, order, isFinished }) }
      // Nothing is lost yet at the first word, so opening a review does not change it. A finished one can be open in another
      // tab, which still shows its results. Doing it again gives it a place to go on from after the first word.
      const isUnchanged =
        index === 0 ? record.index === 0 || record.isFinished : record.index === index && record.order?.join() === order.join()
      return isUnchanged ? old : { ...old, reviewRecord: changeReviewRecord(record, { index, order, isFinished: false }) }
    })
    // The other values are from the same moment as these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, practiceWords, isFinished])

  // The time on the current word is saved when the user stops or leaves the page. Without it, the speed would be too high.
  const timeRef = useRef(0)
  timeRef.current = state.timerData.time
  const { isTyping } = state
  useEffect(() => {
    if (!isTyping || isReviewMode || isExtraPractice) return
    const saveTime = () =>
      setProgress((old) =>
        old?.stats && old.dictId === dictId && old.chapter === chapter && timeRef.current > old.stats.time
          ? { ...old, stats: { ...old.stats, time: timeRef.current } }
          : old,
      )
    // A refresh does not unmount anything.
    window.addEventListener('pagehide', saveTime)
    return () => {
      window.removeEventListener('pagehide', saveTime)
      saveTime()
    }
  }, [isTyping, isReviewMode, isExtraPractice, dictId, chapter, setProgress])

  /** The words in their saved order and the word to continue from, or null to start the chapter over. */
  return useCallback((): SavedChapter | null => {
    if (isReviewMode) {
      // The review saves its own place. One from an older version has no order, and goes on in the order of its list.
      const { index = 0, order, isFinished } = reviewRecord ?? {}
      // As a chapter does. Its last word alone would be saved as another chapter.
      if (isFinished) return null
      const reviewWords = order?.length === chapterWords.length ? toOrder(chapterWords, order) : chapterWords
      return index > 0 && reviewWords && index in reviewWords ? { words: reviewWords, index } : null
    }

    // Read localStorage: the words are set up before the atom has loaded it, and another tab may have saved since.
    const last = readStoredValue<ChapterProgress | null>('chapterProgress', null)
    const progress = last?.dictId === dictId && last.chapter === chapter ? last : readChapterPlace({ dictId, chapter })
    if (!progress) return null

    const { order, index, stats } = progress
    if (isCustomDictId(dictId) && progress.names) {
      const isSame =
        progress.names.length === chapterWords.length &&
        chapterWords.every(({ name }, i) => name === getCurrentName(dictId, progress.names?.[i] ?? ''))
      if (!isSame) return toChangedChapter(progress, chapterWords, words)
    }
    const savedWords = (progress.chapterLength ?? order.length) === chapterWords.length ? toOrder(chapterWords, order) : null
    if (!savedWords || !(index in savedWords)) return null
    return { words: savedWords, index, stats: stats?.userInputLogs.length === order.length ? stats : undefined }
  }, [isReviewMode, reviewRecord, dictId, chapter, words, chapterWords])
}
