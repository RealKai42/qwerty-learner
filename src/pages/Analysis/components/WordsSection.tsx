import { formatDuration, formatNumber, formatPercent } from '../format'
import type { Stage, Stats } from '../stats/collect'
import { getStage } from '../stats/collect'
import DictionaryChapters from './DictionaryChapters'
import GrowthChart from './GrowthChart'
import RecallChart, { getRecallPoints } from './RecallChart'
import { Columns, Section, Totals } from './Section'
import WordDots from './WordDots'
import { Button } from '@/components/ui/button'
import { FOCUS_RING, SURFACE } from '@/components/ui/styles'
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
    <Button type="button" className="phone:-ml-1.5" onClick={start}>
      {t('dailyReview.start', { total: count })}
    </Button>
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

  const totals = [
    { name: t('analysis.totals.letters'), value: formatNumber(stats.letterCount) },
    { name: t('analysis.totals.time'), ...formatDuration(stats.seconds) },
    { name: t('analysis.totals.clean'), value: formatPercent(cleanCount / words.length) },
  ]

  const remembered = counts[1] + counts[2]
  return (
    <Section
      id="stats-words"
      share="words"
      title={t('analysis.words.title', { total: formatNumber(words.length) })}
      note={`${remembered > 0 ? t('analysis.words.remembered', { total: formatNumber(remembered) }) : ''}${t('analysis.words.note')}`}
      actions={<ReviewButton />}
    >
      <WordDots
        label={t('analysis.dotsLabel')}
        words={words}
        stage={selectedStage}
        getTip={(word) => ({ title: word.word, word, detail: t(`analysis.stageDetail.${getStage(word)}`) })}
      />
      <div className="mt-3 -ml-2 flex flex-wrap gap-1">
        {STAGES.map((stage) => (
          <button
            key={stage}
            type="button"
            aria-pressed={stage === selectedStage}
            data-tip={t(`analysis.stageDetail.${stage}`)}
            onClick={() => setSelectedStage((old) => (old === stage ? undefined : stage))}
            className={`flex h-8 items-center gap-2 rounded-md px-2 text-sm text-secondary-foreground ${SURFACE} ${FOCUS_RING} aria-pressed:bg-accent-press aria-pressed:text-foreground phone:h-11`}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: `var(--stage-${stage})` }} />
            {t(`analysis.stage.${stage}`)}
            <span className="font-medium text-foreground tabular-nums">{formatNumber(counts[stage])}</span>
          </button>
        ))}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{t('analysis.words.stages')}</p>

      {/* A user of the cards may not have typed anything yet. */}
      {stats.letterCount > 0 && <Totals totals={totals} />}

      {(hasGrowth || recallPoints) && (
        <Columns>
          {hasGrowth && <GrowthChart stats={stats} today={today} />}
          {recallPoints && <RecallChart points={recallPoints} />}
        </Columns>
      )}
      <DictionaryChapters stats={stats} />
    </Section>
  )
}
