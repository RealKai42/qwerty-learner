import { CurrentWordContext } from '../store'
import { useStableCallback } from '@/hooks/useStableCallback'
import { currentDictInfoAtom } from '@/store'
import type { Word, WordWithIndex } from '@/typings'
import { removeKnownWord } from '@/utils/db/known-words'
import { useAtomValue } from 'jotai'
import { useContext, useEffect, useState } from 'react'

/** How long an undo is offered, in milliseconds. */
export const UNDO_DURATION = 6000

/** The word that the user has just marked as known, for as long as that can be undone. */
export function useMarkedWord(stepWord: (direction: 'prev' | 'next') => void) {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { words, index } = useContext(CurrentWordContext)!
  const { language } = useAtomValue(currentDictInfoAtom)
  const [marked, setMarked] = useState<{ word: Word; index: number; words: WordWithIndex[] }>()
  useEffect(() => {
    if (!marked) return
    const timer = window.setTimeout(() => setMarked(undefined), UNDO_DURATION)
    return () => window.clearTimeout(timer)
  }, [marked])

  const onMarkedKnown = useStableCallback((word: Word) => {
    // The word was saved in the background. The user may have gone on by now.
    if (word === words[index]) stepWord('next')
    setMarked({ word, index: words.indexOf(word as WordWithIndex), words })
  })

  const undoMarked = async () => {
    if (!marked) return
    setMarked(undefined)
    await removeKnownWord(marked.word, language)
    if (marked.words === words && index === marked.index + 1) stepWord('prev')
  }

  return { markedWord: marked?.word, onMarkedKnown, undoMarked, forgetMarked: () => setMarked(undefined) }
}
