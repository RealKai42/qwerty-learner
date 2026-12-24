import type { TypingState } from '../store/type'
import { chapterProgressAtom, currentChapterAtom, currentDictIdAtom, reviewModeInfoAtom } from '@/store'
import { keepChapterPlace, readChapterPlace, removeChapterPlace } from '@/store/chapterPlaces'
import { readStoredValue } from '@/store/readStoredValue'
import type { ChapterProgress, WordWithIndex } from '@/typings'
import { useAtom, useAtomValue } from 'jotai'
import { useCallback, useEffect, useRef } from 'react'

/** The words in the saved order, or null when the order does not fit them. */
function toOrder(words: WordWithIndex[], order: number[]): WordWithIndex[] | null {
  const isValid = new Set(order).size === order.length && order.every((i) => i in words)
  return isValid ? order.map((i) => words[i]) : null
}

/**
 * Remember the word the user stopped at, so that a refresh continues the chapter.
 * The order of the words is saved too, because a shuffled chapter would come back in another order,
 * and a chapter without the known words would come back without the ones marked since.
 */
export function useChapterProgress(chapterWords: WordWithIndex[], state: TypingState) {
  const dictId = useAtomValue(currentDictIdAtom)
  const chapter = useAtomValue(currentChapterAtom)
  const { isReviewMode, reviewRecord } = useAtomValue(reviewModeInfoAtom)
  const [, setProgress] = useAtom(chapterProgressAtom)

  const { index, words: practiceWords, wordCount, correctCount, wrongCount, userInputLogs, wordRecordIds } = state.chapterData
  const { isFinished } = state

  useEffect(() => {
    // Right after a switch, the state still holds the words of the previous chapter.
    if (isReviewMode || !chapterWords.includes(practiceWords[0])) return

    keepChapterPlace({ dictId, chapter })
    if (index > 0 && !isFinished) {
      setProgress({
        dictId,
        chapter,
        index,
        order: practiceWords.map((word) => word.index),
        chapterLength: chapterWords.length,
        stats: { wordCount, correctCount, wrongCount, userInputLogs, wordRecordIds, time: state.timerData.time },
      })
    } else {
      setProgress((old) => (old?.dictId === dictId && old.chapter === chapter ? null : old))
      removeChapterPlace({ dictId, chapter }, isFinished)
    }
    // The counts and the time are saved with the next word or mistake, not on every key and tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, practiceWords, isFinished, wrongCount, wordRecordIds])

  // The time on the current word is saved when the user stops or leaves the page. Without it, the speed would be too high.
  const timeRef = useRef(0)
  timeRef.current = state.timerData.time
  const { isTyping } = state
  useEffect(() => {
    if (!isTyping || isReviewMode) return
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
  }, [isTyping, isReviewMode, dictId, chapter, setProgress])

  /** The words in their saved order and the word to continue from, or null to start the chapter over. */
  return useCallback(() => {
    if (isReviewMode) {
      // The review saves its own place. One from an older version has no order, and goes on in the order of its list.
      const { index = 0, order } = reviewRecord ?? {}
      const words = order?.length === chapterWords.length ? toOrder(chapterWords, order) : chapterWords
      return index > 0 && words && index in words ? { words, index, stats: undefined, isFromOtherChapter: false } : null
    }

    // Read localStorage: the words are set up before the atom has loaded it, and another tab may have saved since.
    const last = readStoredValue<ChapterProgress | null>('chapterProgress', null)
    const isFromOtherChapter = last?.dictId !== dictId || last.chapter !== chapter
    const progress = isFromOtherChapter ? readChapterPlace({ dictId, chapter }) : last
    if (!progress) return null

    const { order, index, stats } = progress
    const words = (progress.chapterLength ?? order.length) === chapterWords.length ? toOrder(chapterWords, order) : null
    if (!words || !(index in words)) return null
    return { words, index, stats: stats?.userInputLogs.length === order.length ? stats : undefined, isFromOtherChapter }
  }, [isReviewMode, reviewRecord, dictId, chapter, chapterWords])
}
