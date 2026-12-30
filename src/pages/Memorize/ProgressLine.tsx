import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import type { DictProgress, PlanSettings } from '@/utils/memorize'
import { useTranslation } from 'react-i18next'

/** With fewer days than this, days say it best. With more months than this, the time would only discourage. */
const MAX_DAYS = 60
const MAX_MONTHS = 24

type ProgressLineProps = { progress: DictProgress; settings: PlanSettings; hasName?: boolean; className?: string }

/** How much of the dictionary the user has learned, and how long the rest takes. */
export default function ProgressLine({ progress, settings, hasName = true, className }: ProgressLineProps) {
  const { t, i18n } = useTranslation()
  const { learnedCount, knownCount, totalCount, days, isMeasured } = progress
  const dict = settings.place && idDictionaryMap[settings.place.dictId]
  const name = settings.source === 'wordBook' ? t('memorize.settings.wordBook') : dict && getDictionaryName(dict)
  if (!name || totalCount === 0) return null

  const months = Math.round(days / 30)
  const time = days < MAX_DAYS ? t('memorize.pace.days', { count: days }) : t('memorize.pace.months', { count: months })
  const pace =
    learnedCount + knownCount === totalCount
      ? t('memorize.pace.finished')
      : months > MAX_MONTHS
        ? undefined
        : isMeasured
          ? t('memorize.pace.measured', { time })
          : t('memorize.pace.planned', { count: settings.newPerDay, time })
  const parts = [
    hasName
      ? t('memorize.pace.learned', { name, learned: learnedCount, total: totalCount })
      : t('memorize.pace.learnedOnly', { learned: learnedCount, total: totalCount }),
    knownCount > 0 && t('memorize.pace.known', { total: knownCount }),
    pace,
  ].filter(Boolean)
  return <p className={className}>{parts.join(i18n.language === 'zh' ? '，' : '. ')}</p>
}
