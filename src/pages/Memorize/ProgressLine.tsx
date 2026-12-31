import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import type { DictProgress, PlanSettings } from '@/utils/memorize'
import { useTranslation } from 'react-i18next'

type ProgressLineProps = { progress: DictProgress; settings: PlanSettings; hasName?: boolean; className?: string }

/** How much of the dictionary the user has practiced, in the chapters or here. The statistics count the same words. */
export default function ProgressLine({ progress, settings, hasName = true, className }: ProgressLineProps) {
  const { t, i18n } = useTranslation()
  const { practicedCount, practicedKnownCount, otherKnownCount, totalCount } = progress
  const dict = settings.place && idDictionaryMap[settings.place.dictId]
  const name = settings.source === 'wordBook' ? t('memorize.settings.wordBook') : dict && getDictionaryName(dict)
  if (!name || totalCount === 0) return null

  const counts = { practiced: practicedCount.toLocaleString(), total: totalCount.toLocaleString() }
  const parts = [
    hasName ? t('memorize.pace.practiced', { name, ...counts }) : t('memorize.pace.practicedOnly', counts),
    practicedKnownCount > 0 && t('memorize.pace.known', { total: practicedKnownCount.toLocaleString() }),
    otherKnownCount > 0 && t('memorize.pace.otherKnown', { total: otherKnownCount.toLocaleString() }),
    practicedCount + otherKnownCount === totalCount && t('memorize.pace.finished'),
  ].filter(Boolean)
  return <p className={className}>{parts.join(i18n.language === 'zh' ? '，' : '. ')}</p>
}
