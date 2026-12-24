import type { Totals } from '../totals'
import InfoBox from '@/pages/Typing/components/Speed/InfoBox'
import { formatDuration } from '@/utils'
import { useTranslation } from 'react-i18next'

export default function TotalsRow({ totals }: { totals: Totals }) {
  const { t } = useTranslation()
  return (
    <div data-testid="totals" className="flex items-baseline justify-center gap-6 md:gap-10">
      <InfoBox info={formatDuration(totals.seconds)} description={t('speed.time')} />
      <InfoBox info={`${totals.keyCount}`} description={t('speed.input')} />
      <InfoBox info={`${totals.wpm}`} description="WPM" />
      <InfoBox info={`${totals.accuracy}%`} description={t('result.accuracy')} />
    </div>
  )
}
