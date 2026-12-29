import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import type { DictProgress, PlanSettings } from '@/utils/memorize'
import { useTranslation } from 'react-i18next'

/** With fewer days than this, days say it best, and with fewer months, months. */
const MAX_DAYS = 60
const MAX_MONTHS = 24

type ProgressLineProps = { progress: DictProgress; settings: PlanSettings; hasName?: boolean; className?: string }

/** How much of the dictionary the user has learned, and how long the rest takes. */
export default function ProgressLine({ progress, settings, hasName = true, className }: ProgressLineProps) {
  const { t, i18n } = useTranslation()
  const { learnedCount, totalCount, days, isMeasured } = progress
  const dict = settings.place && idDictionaryMap[settings.place.dictId]
  const name = settings.source === 'wordBook' ? t('memorize.settings.wordBook') : dict && getDictionaryName(dict)
  if (!name || totalCount === 0) return null

  const months = Math.round(days / 30)
  const time =
    days < MAX_DAYS
      ? t('memorize.pace.days', { count: days })
      : months < MAX_MONTHS
        ? t('memorize.pace.months', { count: months })
        : t('memorize.pace.years', { count: Math.round(days / 365) })
  const pace =
    learnedCount === totalCount
      ? t('memorize.pace.finished')
      : isMeasured
        ? t('memorize.pace.measured', { time })
        : t('memorize.pace.planned', { count: settings.newPerDay, time })
  return (
    <p className={className}>
      {hasName
        ? t('memorize.pace.learned', { name, learned: learnedCount, total: totalCount })
        : t('memorize.pace.learnedOnly', { learned: learnedCount, total: totalCount })}
      {i18n.language === 'zh' ? '，' : '. '}
      {pace}
    </p>
  )
}
