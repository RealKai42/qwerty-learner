import type { LineTyper } from '../SentenceTyper'
import type { LineScore } from '../totals'
import { getTotals } from '../totals'
import InfoBox from '@/pages/Typing/components/Speed/InfoBox'
import { formatDuration } from '@/utils'
import { useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'

type TotalsRowProps = {
  results: Record<string, LineScore | undefined>
  typer: LineTyper
  /** The key in `results` of a sentence of the typer. */
  getKey: (line: number) => string
  /** A phone has no room for the number of keys. */
  hasKeyCount?: boolean
}

/** The numbers move with every key, as they do under a word. The sentence in hand counts with what is typed of it. */
export default function TotalsRow({ results, typer, getKey, hasKeyCount = true }: TotalsRowProps) {
  const { t } = useTranslation()
  // The typer changes its numbers in place. The count of keys tells when to read them again.
  useSyncExternalStore(typer.subscribe, () => {
    const progress = typer.progress
    return progress ? `${progress.line} ${progress.correctCount} ${progress.wrongCount}` : ''
  })
  const progress = typer.progress
  // Typed once more, a sentence counts anew from its first key.
  const totals = getTotals({ results: progress ? { ...results, [getKey(progress.line)]: { ...progress, mistakes: [] } } : results })

  return (
    <div data-testid="totals" className="flex items-baseline justify-center gap-6 md:gap-10">
      <InfoBox info={formatDuration(totals.seconds)} description={t('speed.time')} />
      {hasKeyCount && <InfoBox info={`${totals.keyCount}`} description={t('speed.input')} />}
      <InfoBox info={`${totals.wpm}`} description="WPM" />
      <InfoBox info={`${totals.accuracy}%`} description={t('result.accuracy')} />
    </div>
  )
}
