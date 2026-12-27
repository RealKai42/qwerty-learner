import type { PosterKind } from '../share/posters'
import ShareButton from './ShareButton'
import NumberTicker from '@/components/magicui/number-ticker'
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
            <h2 className="text-xl leading-7 font-semibold text-foreground">{title}</h2>
            {share && <ShareButton kind={share} title={title} />}
          </div>
          {note && <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>}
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
            <h3 className="text-[15px] leading-6 font-semibold text-foreground">{title}</h3>
            {share && <ShareButton kind={share} title={title} className="-my-0.5" />}
          </div>
          {note && <p className="text-sm text-muted-foreground">{note}</p>}
        </div>
        {actions}
      </div>
      <div className="mt-3.5">{children}</div>
    </div>
  )
}

export type Total = { name: string; value: string; unit?: string }

/** What is only a number counts up. */
function Count({ value }: { value: string }) {
  if (!/^[\d,]+(\.\d+)?%?$/.test(value)) return <>{value}</>
  const end = value.endsWith('%') ? '%' : ''
  const minimumFractionDigits = value.match(/\.(\d+)/)?.[1].length ?? 0
  return (
    <NumberTicker
      value={Number(value.replace(/[,%]/g, ''))}
      format={(value) => `${value.toLocaleString('en', { minimumFractionDigits })}${end}`}
    />
  )
}

/** A few large numbers. */
export function Totals({ totals }: { totals: Total[] }) {
  return (
    <dl className="mt-6 flex flex-wrap gap-x-12 gap-y-3 phone:justify-between phone:gap-x-6">
      {totals.map(({ name, value, unit }) => (
        <div key={name} className="flex flex-col-reverse">
          <dt className="text-sm text-muted-foreground">{name}</dt>
          <dd className="flex items-baseline text-[28px] leading-9 font-semibold text-foreground tabular-nums">
            <Count value={value} />
            {unit && <span className="ml-1 text-[15px] leading-none font-medium">{unit}</span>}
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
    <div role="group" aria-label={label} className="flex shrink-0 gap-0.5 rounded-lg bg-muted p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="h-7 rounded-md px-3 text-sm whitespace-nowrap text-secondary-foreground focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-white aria-pressed:font-medium aria-pressed:text-foreground aria-pressed:shadow-xs dark:aria-pressed:bg-gray-700 phone:h-11 phone:px-4 phone:text-[15px]"
        >
          {option.name}
        </button>
      ))}
    </div>
  )
}
