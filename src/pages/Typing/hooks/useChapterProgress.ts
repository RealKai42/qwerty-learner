import type { TypingState } from '../store/type'
import { chapterProgressAtom, currentChapterAtom, currentDictIdAtom, isReviewModeAtom } from '@/store'
import type { WordWithIndex } from '@/typings'
import { useAtom, useAtomValue, useStore } from 'jotai'
import { useCallback, useEffect } from 'react'

/**
 * Remember the word the user stopped at, so that a refresh continues the chapter.
 * The order of the words is saved too, because a shuffled chapter would come back in another order.
 */
export function useChapterProgress(words: WordWithIndex[], state: TypingState) {
  const store = useStore()
  const dictId = useAtomValue(currentDictIdAtom)
  const chapter = useAtomValue(currentChapterAtom)
  const isReviewMode = useAtomValue(isReviewModeAtom)
  const [, setProgress] = useAtom(chapterProgressAtom)

  const { index, words: practiceWords } = state.chapterData
  const { isFinished } = state

  useEffect(() => {
    // Right after a switch, the state still holds the words of the previous chapter.
    if (isReviewMode || words.length === 0 || !practiceWords.includes(words[0])) return

    if (index > 0 && !isFinished) {
      setProgress({ dictId, chapter, index, order: practiceWords.map((word) => word.index) })
    } else {
      setProgress((old) => (old?.dictId === dictId && old.chapter === chapter ? null : old))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, practiceWords, isFinished])

  /** The words in their saved order and the word to continue from, or null to start the chapter over. */
  return useCallback(() => {
    // Read the store: the value of the first render is not loaded from localStorage yet.
    const progress = store.get(chapterProgressAtom)
    if (isReviewMode || !progress || progress.dictId !== dictId || progress.chapter !== chapter) return null

    const { order, index } = progress
    const isSameChapter = order.length === words.length && new Set(order).size === words.length && order.every((i) => i in words)
    if (!isSameChapter || !(index in words)) return null
    return { words: order.map((i) => words[i]), index }
  }, [store, isReviewMode, dictId, chapter, words])
}
