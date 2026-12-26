import type { LineTyper } from '../SentenceTyper'
import classNames from 'classnames'
import { useSyncExternalStore } from 'react'

type SentenceDotProps = {
  state: 'current' | 'open' | 'missed' | 'right'
  typer: LineTyper
  /** The width. */
  className?: string
}

/** The mark of one sentence below the text. That of the current one fills with every key. */
export default function SentenceDot({ state, typer, className = 'w-2.5 lg:w-4' }: SentenceDotProps) {
  return (
    <span
      data-testid="dot"
      data-state={state}
      className={classNames('h-1 overflow-hidden rounded-full transition-colors duration-300', className, {
        'bg-gray-200 dark:bg-gray-700': state === 'open' || state === 'current',
        'bg-amber-500 dark:bg-amber-400': state === 'missed',
        'bg-green-600 dark:bg-green-400': state === 'right',
      })}
    >
      {state === 'current' && <Filling typer={typer} />}
    </span>
  )
}

function Filling({ typer }: { typer: LineTyper }) {
  const share = useSyncExternalStore(typer.subscribe, () => typer.lineShare)
  return (
    <span
      // A little of it is there before the first key, to show where the user is.
      className="block h-full min-w-[4px] rounded-full bg-indigo-600 transition-[width] duration-100 motion-reduce:transition-none dark:bg-indigo-300"
      style={{ width: `${Math.round(share * 100)}%` }}
    />
  )
}
