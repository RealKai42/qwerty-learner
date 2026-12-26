import { formatDay, toDate } from '../format'
import { useElementWidth } from '../hooks/useElementWidth'
import { getMonthNames } from '../monthNames'
import type { Stats } from '../stats/collect'
import { getMonday, getWeekday } from '../stats/collect'
import { getDayLevel } from '../stats/levels'
import { describeDay } from './describeDay'
import { useIsPhone } from '@/hooks/useIsPhone'
import type { KeyboardEvent } from 'react'
import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

const MAX_CELL = 20
const TOP = 22
/** On a phone, the days stay large enough for a finger, and the older ones are a swipe away. */
const PHONE_CELL = 24
const STEPS: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }

type PracticeCalendarProps = {
  days: Stats['days']
  /** The first and the last day to show. */
  range: [number, number]
  today: number
  selectedDay: number
  onSelect: (day: number) => void
}

export default function PracticeCalendar({ days, range: [first, last], today, selectedDay, onSelect }: PracticeCalendarProps) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const width = useElementWidth(ref)
  const isPhone = useIsPhone()
  const start = getMonday(first)
  const getColumn = (day: number) => Math.floor((day - start) / 7)
  const columns = getColumn(last) + 1
  const cell = isPhone ? PHONE_CELL : Math.min(MAX_CELL, width / columns)
  const size = cell * 0.82

  useLayoutEffect(() => {
    if (isPhone && ref.current) ref.current.scrollLeft = ref.current.scrollWidth
  }, [isPhone, width, start])

  const onKeyDown = (event: KeyboardEvent) => {
    const step = STEPS[event.key]
    if (!step || event.metaKey || event.ctrlKey || event.altKey) return
    event.preventDefault()
    const day = selectedDay + step
    if (day >= start && day <= last) onSelect(day)
  }

  return (
    <div
      ref={ref}
      // One stop for the keyboard instead of one for each day. The details beside it are read out when they change.
      role="application"
      aria-label={t(isPhone ? 'analysis.calendar.labelOnPhone' : 'analysis.calendar.label')}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className="rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-4 phone:-mx-column phone:overflow-x-auto phone:px-column phone:[scrollbar-width:none] dark:focus-visible:ring-offset-gray-900"
      style={{ height: TOP + 7 * cell }}
    >
      <svg width={isPhone ? columns * cell : width} height={TOP + 7 * cell} className="block overflow-visible">
        {/* The month of the first day has a name too when it starts with it. */}
        {getMonthNames(start - 1, last - 14, 12).map(({ x, text }) => (
          <text key={x} x={Math.ceil((x - start) / 7) * cell} y={12}>
            {text}
          </text>
        ))}
        {Array.from({ length: last - start + 1 }, (_, i) => start + i).map((day) => {
          const stats = days.get(day)
          const date = formatDay(day, toDate(day).getUTCFullYear() === toDate(today).getUTCFullYear() ? day : today)
          return (
            <rect
              key={day}
              x={getColumn(day) * cell}
              y={TOP + getWeekday(day) * cell}
              width={size}
              height={size}
              rx={size * 0.22}
              fill={`var(--level-${getDayLevel(stats?.letters ?? 0)})`}
              stroke={day === selectedDay ? 'var(--accent)' : 'transparent'}
              strokeWidth={2}
              data-day={day}
              // The box below says the same, and a finger has no pointer to rest.
              data-tip={isPhone ? undefined : `${date}\n${stats ? describeDay(stats, t) : t('analysis.calendar.none')}`}
              className="cursor-pointer"
              onClick={() => onSelect(day)}
            />
          )
        })}
      </svg>
    </div>
  )
}
