import { formatDuration, formatNumber, formatPercent } from '../format'
import type { Stage } from '../stats/collect'
import type { SentenceItem, TextStats } from '../stats/collectTexts'
import { getTextSpeed } from '../stats/collectTexts'
import Bars from './Bars'
import Chips from './Chips'
import { Columns, Figure, Section, Totals } from './Section'
import WordDots from './WordDots'
import { PRIMARY_BUTTON } from '@/components/ui/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { useIsPhone } from '@/hooks/useIsPhone'
import type { SentenceMode } from '@/utils/db/sentences'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

const STAGES: Stage[] = [0, 1, 2]
const MODES: SentenceMode[] = ['copy', 'cloze', 'translation', 'dictation']
/** Fewer sentences than this say little about a way to type. */
const MIN_MODE_COUNT = 10
const MAX_WORDS = 12

/** The example sentences of the dictionaries: which ones the user can write without their English. */
export default function SentencesSection({ texts }: { texts: TextStats }) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const navigate = useNavigate()
  const state = useNextPageState()
  const [selectedStage, setSelectedStage] = useState<Stage>()
  const { sentences, modes, sentenceTotals: totals, sentenceMistakes, dueCount } = texts
  const counts = useMemo(() => {
    const counts = [0, 0, 0]
    sentences.forEach(({ stage }) => (counts[stage] += 1))
    return counts
  }, [sentences])

  const shownModes = MODES.filter((mode) => modes[mode].total >= MIN_MODE_COUNT)
  const fromMemory = modes.translation.total >= MIN_MODE_COUNT ? modes.translation : undefined
  const copySpeed = Math.round(getTextSpeed(texts.sentenceCopy))
  const remembered = counts[1] + counts[2]
  const getTip = (item: SentenceItem) => ({ title: item.word, sentence: item, detail: t(`analysis.sentences.stageDetail.${item.stage}`) })

  return (
    <Section
      id="stats-sentences"
      share="sentences"
      title={t('analysis.sentences.title', { total: formatNumber(sentences.length) })}
      note={`${remembered > 0 ? t('analysis.sentences.remembered', { total: formatNumber(remembered) }) : ''}${t(
        'analysis.sentences.note',
      )}`}
      actions={
        // The sentences are only typed on a computer so far.
        !isPhone &&
        dueCount > 0 && (
          <button type="button" className={PRIMARY_BUTTON} onClick={() => navigate('/sentences', { state })}>
            {t('analysis.sentences.review', { total: dueCount })}
          </button>
        )
      }
    >
      <WordDots label={t('analysis.sentences.dotsLabel')} words={sentences} stage={selectedStage} getTip={getTip} />
      <div className="-ml-2 mt-3 flex flex-wrap gap-1">
        {STAGES.map((stage) => (
          <button
            key={stage}
            type="button"
            aria-pressed={stage === selectedStage}
            data-tip={t(`analysis.sentences.stageDetail.${stage}`)}
            onClick={() => setSelectedStage((old) => (old === stage ? undefined : stage))}
            className="flex h-8 items-center gap-2 rounded-md px-2 text-sm text-gray-600 phone:h-11 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 aria-pressed:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800 dark:aria-pressed:bg-gray-800"
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: `var(--stage-${stage})` }} />
            {t(`analysis.stage.${stage}`)}
            <span className="font-medium tabular-nums text-gray-900 dark:text-gray-100">{formatNumber(counts[stage])}</span>
          </button>
        ))}
      </div>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t('analysis.sentences.stages')}</p>

      <Totals
        totals={[
          { name: t('analysis.texts.typed'), value: formatNumber(totals.count), unit: t('analysis.texts.times') },
          { name: t('analysis.texts.time'), ...formatDuration(totals.ms / 1000) },
          ...(copySpeed > 0 ? [{ name: t('analysis.texts.copySpeed'), value: `${copySpeed}`, unit: 'WPM' }] : []),
        ]}
      />

      {(shownModes.length > 0 || sentenceMistakes.length > 0) && (
        <Columns>
          {shownModes.length > 0 && (
            <Figure
              title={
                fromMemory
                  ? t('analysis.sentences.modes.fromMemory', { share: formatPercent(fromMemory.clean / fromMemory.total) })
                  : t('analysis.sentences.modes.title')
              }
              note={t('analysis.sentences.modes.note')}
            >
              <Bars
                bars={shownModes.map((mode) => ({
                  name: t(`sentence.hint.${mode}`),
                  value: modes[mode].clean / modes[mode].total,
                  text: t('analysis.sentences.modes.count', {
                    share: formatPercent(modes[mode].clean / modes[mode].total),
                    total: formatNumber(modes[mode].total),
                  }),
                }))}
                max={1}
                color="var(--stage-1)"
              />
            </Figure>
          )}
          {sentenceMistakes.length > 0 && (
            <Figure title={t('analysis.sentences.mistakes')} note={t('analysis.texts.mistakesNote')}>
              <Chips words={sentenceMistakes.slice(0, MAX_WORDS)} />
            </Figure>
          )}
        </Columns>
      )}
    </Section>
  )
}
