import { formatNumber, formatPercent } from '../format'
import type { Stage, Stats } from '../stats/collect'
import { getStage } from '../stats/collect'
import DictionaryChapters from './DictionaryChapters'
import GrowthChart from './GrowthChart'
import RecallChart, { getRecallPoints } from './RecallChart'
import { Columns, Section } from './Section'
import WordDots from './WordDots'
import { PRIMARY_BUTTON } from '@/components/ui/styles'
import { useReviewCount, useStartReview } from '@/pages/Typing/components/DailyReview/useDailyReview'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

const STAGES: Stage[] = [0, 1, 2]
const MIN_GROWTH_WEEKS = 3

function ReviewButton() {
  const { t } = useTranslation()
  const [revision, setRevision] = useState(0)
  const count = useReviewCount(revision)
  const startReview = useStartReview()
  if (count === 0) return null

  const start = async () => {
    // Every due word can be gone from its dictionary.
    if (!(await startReview())) setRevision((old) => old + 1)
  }
  return (
    <button type="button" className={PRIMARY_BUTTON} onClick={start}>
      {t('dailyReview.start', { total: count })}
    </button>
  )
}

export default function WordsSection({ stats, today }: { stats: Stats; today: number }) {
  const { t } = useTranslation()
  const [selectedStage, setSelectedStage] = useState<Stage>()
  const { words, growth } = stats
  const counts = useMemo(() => {
    const counts = [0, 0, 0]
    words.forEach((word) => (counts[getStage(word)] += 1))
    return counts
  }, [words])
  const cleanCount = useMemo(() => words.filter(({ mistakeCount }) => mistakeCount === 0).length, [words])
  const recallPoints = getRecallPoints(stats.recall)
  const hasGrowth = growth.length >= MIN_GROWTH_WEEKS

  const hours = stats.seconds / 3600
  const totals = [
    { name: t('analysis.totals.letters'), value: formatNumber(stats.letterCount) },
    hours >= 1
      ? { name: t('analysis.totals.time'), value: hours.toFixed(1), unit: t('analysis.totals.hours') }
      : { name: t('analysis.totals.time'), value: `${Math.round(stats.seconds / 60)}`, unit: t('analysis.totals.minutes') },
    { name: t('analysis.totals.clean'), value: formatPercent(cleanCount / words.length) },
  ]

  const remembered = counts[1] + counts[2]
  return (
    <Section
      id="stats-words"
      title={t('analysis.words.title', { total: formatNumber(words.length) })}
      note={`${remembered > 0 ? t('analysis.words.remembered', { total: formatNumber(remembered) }) : ''}${t('analysis.words.note')}`}
      actions={<ReviewButton />}
    >
      <WordDots words={words} stage={selectedStage} />
      <div className="-ml-2 mt-3 flex flex-wrap gap-1">
        {STAGES.map((stage) => (
          <button
            key={stage}
            type="button"
            aria-pressed={stage === selectedStage}
            data-tip={t(`analysis.stageDetail.${stage}`)}
            onClick={() => setSelectedStage((old) => (old === stage ? undefined : stage))}
            className="flex h-8 items-center gap-2 rounded-md px-2 text-sm text-gray-600 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 aria-pressed:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800 dark:aria-pressed:bg-gray-800"
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: `var(--stage-${stage})` }} />
            {t(`analysis.stage.${stage}`)}
            <span className="font-medium tabular-nums text-gray-900 dark:text-gray-100">{formatNumber(counts[stage])}</span>
          </button>
        ))}
      </div>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t('analysis.words.stages')}</p>

      <dl className="mt-6 flex flex-wrap gap-x-12 gap-y-3">
        {totals.map(({ name, value, unit }) => (
          <div key={name} className="flex flex-col-reverse">
            <dt className="text-sm text-gray-500 dark:text-gray-400">{name}</dt>
            <dd className="flex items-baseline text-[28px] font-semibold tabular-nums leading-9 text-gray-900 dark:text-gray-100">
              {value}
              {unit && <span className="ml-1 text-[15px] font-medium leading-none">{unit}</span>}
            </dd>
          </div>
        ))}
      </dl>

      {(hasGrowth || recallPoints) && (
        <Columns>
          {hasGrowth && <GrowthChart growth={growth} today={today} />}
          {recallPoints && <RecallChart points={recallPoints} />}
        </Columns>
      )}
      <DictionaryChapters stats={stats} />
    </Section>
  )
}
