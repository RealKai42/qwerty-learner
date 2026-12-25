import { formatDay, toDate } from '../format'
import { useElementWidth } from '../hooks/useElementWidth'
import { getMonthNames } from '../monthNames'
import type { Stats } from '../stats/collect'
import { getMonday, getWeekday } from '../stats/collect'
import { describeDay } from './describeDay'
import type { KeyboardEvent } from 'react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'

const MAX_CELL = 20
const TOP = 22
const STEPS: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }

/**
 * By the letters, so that words, sentences and articles count alike. A chapter of 20 words has about 140, and the
 * strongest colour is for a day with five chapters.
 */
const getLevel = (letters: number) => (letters === 0 ? 0 : letters < 140 ? 1 : letters < 350 ? 2 : letters < 700 ? 3 : 4)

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
  const start = getMonday(first)
  const getColumn = (day: number) => Math.floor((day - start) / 7)
  const cell = Math.min(MAX_CELL, width / (getColumn(last) + 1))
  const size = cell * 0.82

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
      aria-label={t('analysis.calendar.label')}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className="rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-4 dark:focus-visible:ring-offset-gray-900"
      style={{ height: TOP + 7 * cell }}
    >
      <svg width={width} height={TOP + 7 * cell} className="block overflow-visible">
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
              fill={`var(--level-${getLevel(stats?.letters ?? 0)})`}
              stroke={day === selectedDay ? 'var(--accent)' : 'transparent'}
              strokeWidth={2}
              data-day={day}
              data-tip={`${date}\n${stats ? describeDay(stats, t) : t('analysis.calendar.none')}`}
              className="cursor-pointer"
              onClick={() => onSelect(day)}
            />
          )
        })}
      </svg>
    </div>
  )
}
