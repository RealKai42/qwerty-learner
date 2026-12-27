import { useTranslation } from 'react-i18next'

/** Everything in this group or part has been typed. */
export default function DoneDot() {
  const { t } = useTranslation()
  return (
    <span
      role="img"
      aria-label={t('sentence.typed')}
      title={t('sentence.typed')}
      className="h-1.5 w-1.5 shrink-0 rounded-full bg-success"
    />
  )
}
