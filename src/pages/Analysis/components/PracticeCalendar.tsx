import { formatDay, toDate } from '../format'
import { getMonthNames } from '../monthNames'
import type { Stats } from '../stats/collect'
import { getMonday, getWeekday } from '../stats/collect'
import { useTranslation } from 'react-i18next'

const CELL = 16
const TOP = 20

/** A chapter has 20 words. The darkest colour is for a day with five chapters. */
const getLevel = (count: number) => (count === 0 ? 0 : count < 20 ? 1 : count < 50 ? 2 : count < 100 ? 3 : 4)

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
  const start = getMonday(first)
  const getColumn = (day: number) => Math.floor((day - start) / 7)
  const columns = getColumn(last) + 1

  return (
    <svg
      role="img"
      aria-label={t('analysis.calendar.label')}
      viewBox={`0 0 ${columns * CELL - 3} ${TOP + 7 * CELL - 3}`}
      className="block w-full overflow-visible"
      // A short calendar must not have larger squares than a long one.
      style={{ maxWidth: columns < 40 ? columns * 20 : undefined }}
    >
      {getMonthNames(start, last - 14, 12).map(({ x, text }) => (
        <text key={x} x={Math.ceil((x - start) / 7) * CELL} y={11}>
          {text}
        </text>
      ))}
      {Array.from({ length: last - start + 1 }, (_, i) => start + i).map((day) => {
        const count = days.get(day)?.words.size ?? 0
        const date = formatDay(day, toDate(day).getUTCFullYear() === toDate(today).getUTCFullYear() ? day : today)
        return (
          <rect
            key={day}
            x={getColumn(day) * CELL}
            y={TOP + getWeekday(day) * CELL}
            width={CELL - 3}
            height={CELL - 3}
            rx={3}
            fill={`var(--level-${getLevel(count)})`}
            stroke={day === selectedDay ? 'var(--accent)' : 'transparent'}
            strokeWidth={2}
            data-day={day}
            data-tip={`${date}\n${count > 0 ? t('analysis.calendar.words', { total: count }) : t('analysis.calendar.none')}`}
            className="cursor-pointer"
            onClick={() => onSelect(day)}
          />
        )
      })}
    </svg>
  )
}
