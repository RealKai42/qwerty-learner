import { formatDay, formatNumber } from '../format'
import { getMonthNames } from '../monthNames'
import type { Stats } from '../stats/collect'
import Plot from './Plot'
import { Figure } from './Section'
import { useTranslation } from 'react-i18next'

const HEIGHT = 180
const LEFT = 42
const RIGHT = 8
const TOP = 8
const BOTTOM = 26
const STAGES = [2, 1, 0] as const

/** How many words the user has practiced over time, with the ones that they remember below. */
export default function GrowthChart({ growth, today }: { growth: Stats['growth']; today: number }) {
  const { t } = useTranslation()
  const points = growth.map(({ day, stages }) => ({ day: Math.min(day, today), stages, total: stages[0] + stages[1] + stages[2] }))
  const last = points[points.length - 1]
  const lastMonth = [...points].reverse().find(({ day }) => day <= today - 28)
  const added = last.total - (lastMonth?.total ?? 0)

  const title = added > 0 ? t('analysis.growth.added', { total: formatNumber(added) }) : t('analysis.growth.title')
  return (
    <Figure title={title} note={t('analysis.growth.note')}>
      <Plot label={title} height={HEIGHT}>
        {(width) => <Areas points={points} width={width} today={today} />}
      </Plot>
    </Figure>
  )
}

type Point = { day: number; stages: readonly number[]; total: number }

function Areas({ points, width, today }: { points: Point[]; width: number; today: number }) {
  const { t } = useTranslation()
  const first = points[0].day
  const last = points[points.length - 1]
  const step = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find((step) => last.total / step <= 4) ?? 10_000
  const max = last.total * 1.03
  const toX = (day: number) => LEFT + ((width - LEFT - RIGHT) * (day - first)) / (last.day - first || 1)
  const toY = (count: number) => TOP + (HEIGHT - TOP - BOTTOM) * (1 - count / max)

  // Each stage lies on the ones that are remembered better.
  const getTop = (stages: readonly number[], stage: number) => stages.slice(stage).reduce((sum, count) => sum + count, 0)
  const getArea = (stage: number) => {
    const top = points.map(({ day, stages }) => `${toX(day).toFixed(1)},${toY(getTop(stages, stage)).toFixed(1)}`)
    const bottom = points.map(({ day, stages }) => `${toX(day).toFixed(1)},${toY(getTop(stages, stage + 1)).toFixed(1)}`)
    return [...top, ...bottom.reverse()].join(' ')
  }

  return (
    <>
      {Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step).map((count) => (
        <g key={count}>
          <line x1={LEFT} x2={width - RIGHT} y1={toY(count)} y2={toY(count)} stroke="var(--line)" />
          <text x={LEFT - 8} y={toY(count) + 4} textAnchor="end">
            {formatNumber(count)}
          </text>
        </g>
      ))}
      {STAGES.map((stage) => (
        <polygon key={stage} points={getArea(stage)} fill={`var(--stage-${stage})`} />
      ))}
      {getMonthNames(first, last.day).map(({ x, text }) => (
        <text key={x} x={toX(x)} y={HEIGHT - 4} textAnchor="middle">
          {text}
        </text>
      ))}
      {points.map(({ day, stages, total }, i) => {
        const left = i === 0 ? LEFT : (toX(points[i - 1].day) + toX(day)) / 2
        const right = i === points.length - 1 ? width - RIGHT : (toX(points[i + 1].day) + toX(day)) / 2
        const tip = t('analysis.growth.tip', {
          date: formatDay(day, today),
          total: formatNumber(total),
          learning: formatNumber(stages[1]),
          remembered: formatNumber(stages[2]),
        })
        return <rect key={i} x={left} y={0} width={right - left} height={HEIGHT - BOTTOM} fill="transparent" data-tip={tip} />
      })}
    </>
  )
}
