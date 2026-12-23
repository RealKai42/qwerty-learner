import { formatNumber, formatPercent } from '../format'
import type { Stats } from '../stats/collect'
import LineChart from './LineChart'
import { Figure } from './Section'
import { useTranslation } from 'react-i18next'

/** Fewer reviews than this say little. */
const MIN_REVIEWS = 20
const MIN_POINTS = 3

export function getRecallPoints(recall: Stats['recall']) {
  const points = recall
    .map(({ total, right }, gap) => ({ gap, total, share: total > 0 ? right / total : 0 }))
    .filter(({ total }) => total >= MIN_REVIEWS)
  return points.length >= MIN_POINTS ? points : undefined
}

/** How often a word is still right after some days without it. */
export default function RecallChart({ points }: { points: NonNullable<ReturnType<typeof getRecallPoints>> }) {
  const { t } = useTranslation()
  const gapNames = t('analysis.recall.gaps', { returnObjects: true }) as string[]
  const last = points[points.length - 1]
  const title = t('analysis.recall.title', { gap: gapNames[last.gap], share: formatPercent(last.share) })

  return (
    <Figure title={title} note={t('analysis.recall.note')}>
      <LineChart
        label={title}
        range={[0, 1]}
        formatValue={formatPercent}
        points={points.map(({ share, total, gap }, i) => ({
          x: i,
          y: share,
          label: i === 0 || i === points.length - 1 ? formatPercent(share) : undefined,
          tip: t('analysis.recall.tip', { gap: gapNames[gap], share: formatPercent(share), total: formatNumber(total) }),
        }))}
        names={points.map(({ gap }, i) => ({ x: i, text: (t('analysis.recall.shortGaps', { returnObjects: true }) as string[])[gap] }))}
      />
    </Figure>
  )
}
