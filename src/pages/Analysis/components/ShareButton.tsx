import type { PosterKind } from '../share/posters'
import { useShare } from '../share/shareContext'
import { FOCUS_RING } from '@/components/ui/styles'
import { useIsPhone } from '@/hooks/useIsPhone'
import { useTranslation } from 'react-i18next'
import IconShare from '~icons/tabler/share-2'

type ShareButtonProps = {
  kind: PosterKind
  /** The title that the button stands beside. */
  title: string
  /** For the picture of a dictionary. */
  dictId?: string
  className?: string
}

/** Opens the share picture of what the title beside it says. Nothing is there when the data has no picture yet. */
export default function ShareButton({ kind, title, dictId, className = '' }: ShareButtonProps) {
  const { t } = useTranslation()
  const { kinds, open } = useShare()
  const isPhone = useIsPhone()
  if (!kinds.has(kind)) return null
  // The button at the top of the page has all of them but the ones of a single dictionary.
  if (isPhone && !dictId) return null

  return (
    <button
      type="button"
      aria-label={t('analysis.share.open', { title })}
      title={t('analysis.share.button')}
      onClick={() => open(kind, dictId)}
      className={`ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-500 dark:hover:bg-gray-800 dark:hover:text-gray-100 ${FOCUS_RING} ${className} phone:!-my-2 phone:ml-0 phone:h-11 phone:w-11`}
    >
      <IconShare className="h-4 w-4" />
    </button>
  )
}
