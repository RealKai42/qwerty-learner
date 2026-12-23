import { formatDay, formatNumber, toDate } from '../format'
import type { Stats } from '../stats/collect'
import DayDetail from './DayDetail'
import HoursChart from './HoursChart'
import PracticeCalendar from './PracticeCalendar'
import { Section, Switch } from './Section'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

const HALF_YEAR = 181
const YEAR = 364

export default function PracticeSection({ stats, today }: { stats: Stats; today: number }) {
  const { t } = useTranslation()
  const { days } = stats
  const { first, last, years, recentCount } = useMemo(() => {
    const practiced = Array.from(days.keys())
    const first = Math.min(...practiced)
    const thisYear = toDate(today).getUTCFullYear()
    const count = thisYear - toDate(first).getUTCFullYear()
    return {
      first,
      last: Math.max(...practiced),
      years: today - first > YEAR ? Array.from({ length: count }, (_, i) => thisYear - 1 - i) : [],
      recentCount: practiced.filter((day) => day > today - 7 && day <= today).length,
    }
  }, [days, today])

  /** 0 is the past year. */
  const [year, setYear] = useState(0)
  const [selectedDay, setSelectedDay] = useState(Math.min(last, today))
  const range: [number, number] =
    year > 0
      ? [Date.UTC(year, 0, 1) / 86_400_000, Date.UTC(year, 11, 31) / 86_400_000]
      : [today - (today - first < HALF_YEAR ? HALF_YEAR : YEAR), today]

  return (
    <Section
      id="stats-practice"
      title={t('analysis.practice.title', { total: formatNumber(days.size) })}
      note={t('analysis.practice.note', { date: formatDay(first, today), days: recentCount })}
      actions={
        years.length > 0 && (
          <Switch
            label={t('analysis.practice.range')}
            value={year}
            options={[{ value: 0, name: t('analysis.practice.pastYear') }, ...years.map((value) => ({ value, name: `${value}` }))]}
            onChange={setYear}
          />
        )
      }
    >
      <div className="mt-5 grid grid-cols-1 items-start gap-x-8 gap-y-5 lg:grid-cols-[minmax(0,1fr)_14.5rem]">
        <PracticeCalendar days={days} range={range} today={today} selectedDay={selectedDay} onSelect={setSelectedDay} />
        <DayDetail day={selectedDay} today={today} stats={days.get(selectedDay)} />
      </div>
      <HoursChart stats={stats} />
    </Section>
  )
}
