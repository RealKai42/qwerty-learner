import { formatDay, formatNumber, toDate } from '../format'
import type { Stats } from '../stats/collect'
import { MIN_HABIT_DAYS } from '../stats/summarize'
import DayDetail from './DayDetail'
import HoursChart from './HoursChart'
import PracticeCalendar from './PracticeCalendar'
import { Section } from './Section'
import { Segmented } from '@/components/ui/segmented'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

const HALF_YEAR = 181
const YEAR = 364

export default function PracticeSection({ stats, today }: { stats: Stats; today: number }) {
  const { t, i18n } = useTranslation()
  const { days } = stats
  const { first, last, years, recentCount } = useMemo(() => {
    const practiced = Array.from(days.keys())
    const first = Math.min(...practiced)
    const thisYear = toDate(today).getUTCFullYear()
    const count = thisYear - toDate(first).getUTCFullYear()
    return {
      first,
      last: Math.max(...practiced.filter((day) => day <= today), first),
      years: today - first > YEAR ? Array.from({ length: count }, (_, i) => thisYear - 1 - i) : [],
      recentCount: practiced.filter((day) => day > today - 7 && day <= today).length,
    }
  }, [days, today])

  const articleNames = useMemo(
    () =>
      new Map(
        stats.texts.articles.flatMap(({ id, name, nameZh }) => (name ? [[id, i18n.language === 'en' ? name : (nameZh ?? name)]] : [])),
      ),
    [stats.texts, i18n.language],
  )

  /** 0 is the past year. */
  const [year, setYear] = useState(0)
  const [selectedDay, setSelectedDay] = useState(Math.min(last, today))
  const getRange = (year: number): [number, number] =>
    year > 0
      ? [Date.UTC(year, 0, 1) / 86_400_000, Date.UTC(year, 11, 31) / 86_400_000]
      : [today - (today - first < HALF_YEAR ? HALF_YEAR : YEAR), today]
  const range = getRange(year)

  const selectYear = (year: number) => {
    const [start, end] = getRange(year)
    setYear(year)
    // The last day with practice, or an empty one in a year without any.
    setSelectedDay(Math.max(...Array.from(days.keys()).filter((day) => day <= end), start))
  }

  return (
    <Section
      id="stats-practice"
      share="days"
      title={t('analysis.practice.title', { total: formatNumber(days.size) })}
      note={`${t('analysis.practice.note', { date: formatDay(first, today) })}${
        recentCount > 0 ? t('analysis.practice.recent', { days: recentCount }) : ''
      }`}
      actions={
        years.length > 0 && (
          <Segmented
            label={t('analysis.practice.range')}
            value={`${year}`}
            options={[
              { value: '0', name: t('analysis.practice.pastYear') },
              ...years.map((value) => ({ value: `${value}`, name: `${value}` })),
            ]}
            onChange={(year) => selectYear(Number(year))}
          />
        )
      }
    >
      <div className="mt-5 grid grid-cols-1 items-start gap-x-8 gap-y-5 lg:grid-cols-[minmax(0,1fr)_14.5rem]">
        <PracticeCalendar days={days} range={range} today={today} selectedDay={selectedDay} onSelect={setSelectedDay} />
        <DayDetail day={selectedDay} today={today} stats={days.get(selectedDay)} articleNames={articleNames} />
      </div>
      {/* The hours are those of the typing. */}
      {days.size >= MIN_HABIT_DAYS && stats.hours.some((hours) => hours.some((letters) => letters > 0)) && <HoursChart stats={stats} />}
    </Section>
  )
}
