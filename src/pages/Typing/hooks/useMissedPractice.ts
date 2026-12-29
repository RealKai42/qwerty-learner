import { PracticeStatusContext } from '../store'
import { useRepeatChapter } from './useRepeatChapter'
import { missedPracticeAtom } from '@/store'
import type { WordWithIndex } from '@/typings'
import { useAtom } from 'jotai'
import { useCallback, useContext } from 'react'

/** Types only the missed words of a chapter once more, as often as the user wants, and then goes back to the whole chapter. */
export function useMissedPractice() {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { words } = useContext(PracticeStatusContext)!
  const [missedPractice, setMissedPractice] = useAtom(missedPracticeAtom)
  const repeatChapter = useRepeatChapter()

  // Each of these changes the words and the atom at once. In between, a word would belong to the wrong practice.
  const start = useCallback(
    (missedWords: WordWithIndex[]) => {
      setMissedPractice((old) => old ?? { isDictation: true, isTransVisible: true, chapterWords: words })
      // In the same order, the words would come from the order and not from memory.
      repeatChapter(true, missedWords)
    },
    [repeatChapter, setMissedPractice, words],
  )

  const leave = useCallback(() => {
    if (!missedPractice) return
    setMissedPractice(null)
    repeatChapter(false, missedPractice.chapterWords)
  }, [missedPractice, repeatChapter, setMissedPractice])

  return { isMissedPractice: missedPractice !== null, isDictation: missedPractice?.isDictation ?? false, start, leave }
}
