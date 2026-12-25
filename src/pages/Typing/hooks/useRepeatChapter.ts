import { PracticeStatusContext, TypingDispatchContext, TypingStateActionType } from '../store'
import { useIsSkippingKnown } from './useIsSkippingKnown'
import { currentDictInfoAtom } from '@/store'
import type { WordWithIndex } from '@/typings'
import { isKnownWord } from '@/utils/db/known-words'
import { useAtomValue } from 'jotai'
import { useCallback, useContext } from 'react'

/** Starts the chapter over, or a part of it, without the words that became known in it. */
export function useRepeatChapter() {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const dispatch = useContext(TypingDispatchContext)!
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { words: practiceWords } = useContext(PracticeStatusContext)!
  const { language } = useAtomValue(currentDictInfoAtom)
  const isSkippingKnown = useIsSkippingKnown()

  return useCallback(
    (shouldShuffle: boolean, words: WordWithIndex[] = practiceWords) => {
      const unknownWords = isSkippingKnown ? words.filter((word) => !isKnownWord(word, language)) : words
      // With nothing left to learn, the user still wants to repeat the chapter.
      dispatch({ type: TypingStateActionType.REPEAT_CHAPTER, shouldShuffle, words: unknownWords.length > 0 ? unknownWords : words })
    },
    [dispatch, isSkippingKnown, language, practiceWords],
  )
}
