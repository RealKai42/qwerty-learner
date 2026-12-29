import { CurrentWordContext, PracticeStatusContext, TypingContext, TypingDispatchContext } from '.'
import type { TypingDispatch } from '.'
import type { TypingState } from './type'
import { activeTransVisibleAtom } from '@/store'
import { useAtomValue } from 'jotai'
import type { ReactNode } from 'react'
import { useMemo } from 'react'

type TypingProviderProps = { state: TypingState; dispatch: TypingDispatch; children: ReactNode }

/** Splits the state by how often it changes. Typing a letter must not render the header, the sidebar and the footer. */
export default function TypingProvider({ state, dispatch, children }: TypingProviderProps) {
  const { practiceId, isTyping, startKey, isFinished, isShowSkip } = state
  const isTransVisible = useAtomValue(activeTransVisibleAtom)
  const { words, index } = state.chapterData
  const isSavingLastWord = isFinished && state.isSavingRecord
  const hasStarted = state.timerData.time > 0 || index > 0

  const all = useMemo(() => ({ state, dispatch }), [state, dispatch])
  const status = useMemo(
    () => ({ isTyping, isFinished, isTransVisible, words, isSavingLastWord }),
    [isTyping, isFinished, isTransVisible, words, isSavingLastWord],
  )
  const currentWord = useMemo(
    () => ({ practiceId, isTyping, startKey, isFinished, isTransVisible, isShowSkip, words, index, hasStarted }),
    [practiceId, isTyping, startKey, isFinished, isTransVisible, isShowSkip, words, index, hasStarted],
  )

  return (
    <TypingDispatchContext.Provider value={dispatch}>
      <PracticeStatusContext.Provider value={status}>
        <CurrentWordContext.Provider value={currentWord}>
          <TypingContext.Provider value={all}>{children}</TypingContext.Provider>
        </CurrentWordContext.Provider>
      </PracticeStatusContext.Provider>
    </TypingDispatchContext.Provider>
  )
}
