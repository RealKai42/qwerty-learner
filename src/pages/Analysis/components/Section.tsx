import type { PosterKind } from '../share/posters'
import ShareButton from './ShareButton'
import type { ReactNode } from 'react'

type HeadingProps = {
  title: string
  note?: string
  actions?: ReactNode
  /** The share picture that says the same as the title. Its button is only there while the picture is. */
  share?: PosterKind
}

/** One of the groups of the page. */
export function Section({ id, title, note, actions, share, children }: HeadingProps & { id: string; children?: ReactNode }) {
  return (
    <section id={id} aria-label={title} className="scroll-mt-2 py-8">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="min-w-[16rem] flex-1">
          <div className="flex items-start">
            <h2 className="text-xl font-semibold leading-7 text-gray-900 dark:text-gray-100">{title}</h2>
            {share && <ShareButton kind={share} title={title} />}
          </div>
          {note && <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{note}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  )
}

/** One chart in a group. */
export function Figure({ title, note, actions, share, children }: HeadingProps & { children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-start">
            <h3 className="text-[15px] font-semibold leading-6 text-gray-900 dark:text-gray-100">{title}</h3>
            {share && <ShareButton kind={share} title={title} className="-my-0.5" />}
          </div>
          {note && <p className="text-sm text-gray-500 dark:text-gray-400">{note}</p>}
        </div>
        {actions}
      </div>
      <div className="mt-3.5">{children}</div>
    </div>
  )
}

export type Total = { name: string; value: string; unit?: string }

/** A few large numbers. */
export function Totals({ totals }: { totals: Total[] }) {
  return (
    <dl className="mt-6 flex flex-wrap gap-x-12 gap-y-3 phone:justify-between phone:gap-x-6">
      {totals.map(({ name, value, unit }) => (
        <div key={name} className="flex flex-col-reverse">
          <dt className="text-sm text-gray-500 dark:text-gray-400">{name}</dt>
          <dd className="flex items-baseline text-[28px] font-semibold tabular-nums leading-9 text-gray-900 dark:text-gray-100">
            {value}
            {unit && <span className="ml-1 text-[15px] font-medium leading-none">{unit}</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function Columns({ children }: { children: ReactNode }) {
  return <div className="mt-9 grid grid-cols-1 gap-x-12 gap-y-9 md:grid-cols-2">{children}</div>
}

type SwitchProps<T> = { label: string; value: T; options: { value: T; name: string }[]; onChange: (value: T) => void }

export function Switch<T extends string | number>({ label, value, options, onChange }: SwitchProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 gap-0.5 rounded-lg bg-gray-100 p-0.5 dark:bg-gray-800">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="h-7 whitespace-nowrap rounded-md px-3 text-sm text-gray-600 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400 aria-pressed:bg-white aria-pressed:font-medium aria-pressed:text-gray-900 aria-pressed:shadow-xs phone:h-11 phone:px-4 phone:text-[15px] dark:text-gray-300 dark:aria-pressed:bg-gray-700 dark:aria-pressed:text-gray-100"
        >
          {option.name}
        </button>
      ))}
    </div>
  )
}
