import { SentenceTyper } from '../SentenceTyper'
import { usePracticeKeys } from '../usePracticeKeys'
import type { PracticeProps } from '../useSentencePractice'
import { useSentencePractice } from '../useSentencePractice'
import AwayButton from './AwayButton'
import Flow from './Flow'
import SessionDots from './SessionDots'
import TotalsRow from './TotalsRow'

/** Types the sentences of one session. A new session needs a new key. */
export default function Practice(props: PracticeProps) {
  const { sentences, readAloud } = props
  const { typer, items, session, typed, goTo, step, skip } = useSentencePractice(props, (...options) => new SentenceTyper(...options))

  const { isAway, comeBack } = usePracticeKeys({
    typer,
    readAloud,
    onStep: step,
    onEnter: skip,
    hasHiddenWords: () => items[typer.line].mode !== 'copy',
  })

  return (
    <>
      <div className="relative w-full flex-1">
        <Flow
          typer={typer}
          items={items}
          sentences={sentences}
          parts={session.parts}
          current={session.index}
          typed={typed}
          results={session.results}
          isPaused={isAway}
          onChoose={goTo}
        />
        {isAway && <AwayButton onClick={comeBack} />}
      </div>
      <div className="flex w-full shrink-0 flex-col items-center gap-4 pb-5 pt-3">
        <SessionDots session={session} typer={typer} />
        <TotalsRow results={session.results} typer={typer} getKey={(line) => items[line].key} />
      </div>
    </>
  )
}
