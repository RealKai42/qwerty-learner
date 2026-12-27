import { formatNumber, formatPercent } from '../format'
import type { Stats } from '../stats/collect'
import { getUsualHours } from '../stats/summarize'
import Plot from './Plot'
import { Figure } from './Section'
import { useTranslation } from 'react-i18next'

const LEFT = 40
const ROW = 26

export default function HoursChart({ stats }: { stats: Stats }) {
  const { t } = useTranslation()
  const weekdays = t('analysis.weekdays', { returnObjects: true }) as string[]
  const { start, end, share } = getUsualHours(stats)
  const max = Math.max(...stats.hours.flat())
  const title = t(share > 0.5 ? 'analysis.hours.mostly' : 'analysis.hours.most', { start: `${start}:00`, end: `${end}:00` })

  return (
    <div className="mt-9">
      <Figure title={title} note={t('analysis.hours.note', { share: formatPercent(share) })} share="hours">
        <Plot label={title} height={ROW * 7 + 24}>
          {(width) => {
            const column = (width - LEFT) / 24
            return (
              <>
                {stats.hours.map((hours, weekday) => (
                  <g key={weekday}>
                    <text x={0} y={weekday * ROW + 18}>
                      {weekdays[weekday]}
                    </text>
                    {hours.map((count, hour) => (
                      <g key={hour}>
                        <circle
                          cx={LEFT + (hour + 0.5) * column}
                          cy={(weekday + 0.5) * ROW}
                          r={count > 0 ? Math.max(2.5, Math.sqrt(count / max) * Math.min(12, column / 2)) : 1.4}
                          fill={count > 0 ? 'var(--stage-1)' : 'var(--line)'}
                        />
                        <rect
                          x={LEFT + hour * column}
                          y={weekday * ROW}
                          width={column}
                          height={ROW}
                          fill="transparent"
                          data-tip={`${weekdays[weekday]} ${hour}:00\n${
                            count > 0 ? t('analysis.hours.letters', { total: formatNumber(count) }) : t('analysis.calendar.none')
                          }`}
                        />
                      </g>
                    ))}
                  </g>
                ))}
                {(width < 340 ? [0, 6, 12, 18] : [0, 3, 6, 9, 12, 15, 18, 21]).map((hour) => (
                  <text key={hour} x={LEFT + (hour + 0.5) * column} y={ROW * 7 + 20} textAnchor="middle">
                    {`${hour}:00`}
                  </text>
                ))}
              </>
            )
          }}
        </Plot>
      </Figure>
    </div>
  )
}
