import { formatDay, formatPercent, formatSeconds } from '../format'
import { getMonthNames } from '../monthNames'
import type { Stats } from '../stats/collect'
import { isPause } from '../stats/levels'
import { getAccuracy, getHesitantWords, getPairs, getSpeed, getTrend } from '../stats/summarize'
import Bars from './Bars'
import LineChart from './LineChart'
import { Columns, Figure, Section } from './Section'
import TextSpeed, { getTextWeeks } from './TextSpeed'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

const PAIR_COUNT = 5
const WORD_COUNT = 5

export default function SpeedSection({ stats, today }: { stats: Stats; today: number }) {
  const { t } = useTranslation()
  const trend = useMemo(() => getTrend(stats), [stats])
  const pairs = useMemo(() => getPairs(stats, PAIR_COUNT), [stats])
  const words = useMemo(() => getHesitantWords(stats, WORD_COUNT), [stats])

  const details = (pairs || words.length > 0) && (
    <Columns>
      {pairs && (
        <Figure title={t('analysis.pairs.title', { fast: pairs.fast[0].pair, slow: pairs.slow[0].pair })} info={t('analysis.pairs.note')}>
          {(['fast', 'slow'] as const).map((kind) => (
            <div key={kind} className="mb-3">
              <p className="mb-1 text-sm text-muted-foreground">{t(`analysis.pairs.${kind}`)}</p>
              <Bars
                bars={pairs[kind].map(({ pair, time }) => ({ name: pair, value: time, text: formatSeconds(time) }))}
                max={pairs.slow[0].time}
                color={kind === 'fast' ? 'var(--stage-1)' : 'var(--stage-2)'}
              />
            </div>
          ))}
        </Figure>
      )}
      {words.length > 0 && (
        <Figure title={t('analysis.pauses.title')} info={t('analysis.pauses.note')} share="pauses">
          <ul className="text-[22px] leading-10 text-foreground">
            {words.map(({ word, times, usual, longest }) => (
              <li key={word} data-tip={`${word}\n${t('analysis.pauses.tip', { time: formatSeconds(longest) })}`}>
                {Array.from(word).map((letter, i) => (
                  <span key={i}>
                    {i > 0 && isPause(times[i - 1], usual) && (
                      <span
                        className="mx-1 inline-block h-[3px] rounded-sm align-middle"
                        style={{ width: Math.min(times[i - 1] / 14, 80), background: 'var(--series)' }}
                      />
                    )}
                    {letter}
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </Figure>
      )}
    </Columns>
  )

  const textWeeks = getTextWeeks(stats.texts)
  const textSpeed = textWeeks && <TextSpeed weeks={textWeeks} from={stats.texts.weeksFrom} today={today} />

  if (!trend) {
    return (
      <Section
        id="stats-speed"
        title={t('analysis.speed.empty')}
        note={textSpeed ? undefined : t('analysis.speed.emptyNote')}
        info={textSpeed ? t('analysis.speed.note') : undefined}
      >
        {textSpeed}
        {details}
      </Section>
    )
  }

  const [firstSpeed, recentSpeed] = [trend.first, trend.recent].map((week) => Math.round(getSpeed(week)))
  const [firstAccuracy, recentAccuracy] = [trend.first, trend.recent].map(getAccuracy)
  const { weeks, isFaster, isMoreAccurate, length } = trend
  const maxSpeed = Math.ceil(Math.max(...weeks.map(getSpeed)) / 10) * 10
  const minAccuracy = Math.max(0, Math.min(0.95, Math.floor(Math.min(...weeks.map(getAccuracy)) * 20) / 20))
  const names = getMonthNames(weeks[0].day, weeks[weeks.length - 1].day, 6)
  const getWeekName = (day: number) => t('analysis.speed.week', { date: formatDay(day, today) })

  return (
    <Section
      id="stats-speed"
      title={
        isFaster ? t('analysis.speed.faster', { value: recentSpeed - firstSpeed }) : t('analysis.speed.recent', { value: recentSpeed })
      }
      share="speed"
      note={`${t('analysis.speed.change', { weeks: length, first: firstSpeed, recent: recentSpeed })}${
        stats.weeksFrom ? t(stats.weeksFrom === 'phone' ? 'analysis.speed.onPhone' : 'analysis.speed.onComputer') : ''
      }`}
      info={`${t('analysis.speed.note')}${t('analysis.speed.bestInfo')}`}
    >
      <Columns>
        <Figure title={t('analysis.speed.weekly')} note={t('analysis.speed.best', { value: Math.round(Math.max(...weeks.map(getSpeed))) })}>
          <LineChart
            label={t('analysis.speed.weekly')}
            range={[0, maxSpeed]}
            formatValue={(value) => `${value}`}
            points={weeks.map((week) => ({
              x: week.day,
              y: getSpeed(week),
              tip: `${getWeekName(week.day)}\n${Math.round(getSpeed(week))} WPM`,
            }))}
            names={names}
          />
        </Figure>
        <Figure
          title={t(!isMoreAccurate ? 'analysis.accuracy.title' : isFaster ? 'analysis.accuracy.betterToo' : 'analysis.accuracy.better')}
          note={t('analysis.accuracy.note', {
            weeks: length,
            first: formatPercent(firstAccuracy, 1),
            recent: formatPercent(recentAccuracy, 1),
          })}
        >
          <LineChart
            label={t('analysis.accuracy.title')}
            range={[minAccuracy, 1]}
            formatValue={(value) => `${Math.round(value * 1000) / 10}%`}
            points={weeks.map((week) => ({
              x: week.day,
              y: getAccuracy(week),
              tip: `${getWeekName(week.day)}\n${formatPercent(getAccuracy(week), 1)}`,
            }))}
            names={names}
          />
        </Figure>
      </Columns>
      {textSpeed}
      {details}
    </Section>
  )
}
