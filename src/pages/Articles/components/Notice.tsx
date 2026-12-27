import { useEffect, useRef } from 'react'

/** In milliseconds. */
const SHOWN_TIME = 8000

type NoticeProps = {
  text: string
  actions?: { name: string; onClick: () => void }[]
  onHide: () => void
}

/** A message that goes away by itself, but not while the user is on it. A new message needs a new key. */
export default function Notice({ text, actions = [], onHide }: NoticeProps) {
  const ref = useRef<HTMLDivElement>(null)
  const onHideRef = useRef(onHide)
  onHideRef.current = onHide

  useEffect(() => {
    let timer = 0
    const wait = () => {
      timer = window.setTimeout(() => (ref.current?.matches(':hover, :focus-within') ? wait() : onHideRef.current()), SHOWN_TIME)
    }
    wait()
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <div
      ref={ref}
      role="status"
      className="absolute left-1/2 top-2 z-10 flex w-max max-w-[calc(100%-8rem)] -translate-x-1/2 items-center gap-4 rounded-lg bg-gray-100 px-4 py-2 text-sm text-gray-700 dark:bg-gray-800 dark:text-gray-200"
    >
      <span>{text}</span>
      {actions.map(({ name, onClick }) => (
        <button
          key={name}
          type="button"
          className="shrink-0 rounded-sm font-medium text-indigo-600 hover:underline focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-indigo-300"
          onClick={(e) => {
            // The next Space belongs to the sentence.
            e.currentTarget.blur()
            onHide()
            onClick()
          }}
        >
          {name}
        </button>
      ))}
    </div>
  )
}
