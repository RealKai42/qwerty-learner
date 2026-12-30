import { useIsLowDialog } from '@/components/phone/useIsLow'
import { getChangelogUrl } from '@/utils/changelog'
import { useTranslation } from 'react-i18next'

/** For people who want to see what the project does before they support it. The dialog stays open in its own tab. */
export default function ChangelogLink({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  // A low screen or window has room for the ways to pay only.
  if (useIsLowDialog()) return null
  return (
    <a
      href={getChangelogUrl()}
      target="_blank"
      rel="noreferrer"
      className={`self-start rounded-sm text-[13px] leading-5 text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground ${className}`}
    >
      {t('donate.changelog')}
    </a>
  )
}
