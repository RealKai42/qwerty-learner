import { formatDay, formatPercent } from '../format'
import { getMonthNames } from '../monthNames'
import type { TextStats } from '../stats/collectTexts'
import { getTextAccuracy, getTextSpeed } from '../stats/collectTexts'
import LineChart from './LineChart'
import { Columns, Figure } from './Section'
import { useTranslation } from 'react-i18next'

/** A trend needs this many weeks with practice. */
const MIN_WEEKS = 4
/** A few sentences would make the fastest week. This is about ten sentences. */
const MIN_WEEK_KEYS = 500

export function getTextWeeks({ weeks }: TextStats) {
  const sorted = Array.from(weeks, ([day, week]) => ({ day, ...week }))
    .filter(({ correct }) => correct >= MIN_WEEK_KEYS)
    .sort((a, b) => a.day - b.day)
  return sorted.length >= MIN_WEEKS ? sorted : undefined
}

/** The speed and the accuracy in sentences and articles, which count in another way than the words. */
export default function TextSpeed({ weeks, today }: { weeks: NonNullable<ReturnType<typeof getTextWeeks>>; today: number }) {
  const { t } = useTranslation()
  const speeds = weeks.map(getTextSpeed)
  const accuracies = weeks.map(getTextAccuracy)
  const names = getMonthNames(weeks[0].day, weeks[weeks.length - 1].day, 6)
  const getWeekName = (day: number) => t('analysis.speed.week', { date: formatDay(day, today) })

  return (
    <Columns>
      <Figure title={t('analysis.textSpeed.title')} note={t('analysis.textSpeed.note')}>
        <LineChart
          label={t('analysis.textSpeed.title')}
          range={[0, Math.ceil(Math.max(...speeds) / 10) * 10]}
          formatValue={(value) => `${value}`}
          points={weeks.map((week, i) => ({ x: week.day, y: speeds[i], tip: `${getWeekName(week.day)}\n${Math.round(speeds[i])} WPM` }))}
          names={names}
        />
      </Figure>
      <Figure title={t('analysis.textSpeed.accuracy')} note={t('analysis.textSpeed.accuracyNote')}>
        <LineChart
          label={t('analysis.textSpeed.accuracy')}
          range={[Math.max(0, Math.min(0.95, Math.floor(Math.min(...accuracies) * 20) / 20)), 1]}
          formatValue={(value) => `${Math.round(value * 1000) / 10}%`}
          points={weeks.map((week, i) => ({
            x: week.day,
            y: accuracies[i],
            tip: `${getWeekName(week.day)}\n${formatPercent(accuracies[i], 1)}`,
          }))}
          names={names}
        />
      </Figure>
    </Columns>
  )
}
