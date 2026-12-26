import type { LineTyper } from '../SentenceTyper'
import SentenceDot from '../components/SentenceDot'
import type { ComponentProps } from 'react'

export type DotState = ComponentProps<typeof SentenceDot>['state']

/** One mark for each sentence, over the whole width. Each part has its own row, one next to the other. */
export default function PhoneDots({ parts, typer }: { parts: DotState[][]; typer: LineTyper }) {
  return (
    <div className="flex gap-4" aria-hidden>
      {parts.map((dots, part) => (
        <span key={part} className={`flex min-w-0 flex-1 ${dots.length > 20 ? 'gap-0.5' : 'gap-1'}`}>
          {dots.map((state, index) => (
            <SentenceDot key={index} state={state} typer={typer} className="min-w-0 flex-1" />
          ))}
        </span>
      ))}
    </div>
  )
}
