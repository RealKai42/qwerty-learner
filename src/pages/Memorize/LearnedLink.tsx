import { TEXT_LINK } from '@/components/ui/styles'
import type { PageLocationState } from '@/hooks/useBackToPractice'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { cn } from '@/utils/ui'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import IconChevronRight from '~icons/tabler/chevron-right'

/** The way to the list of the learned words, which leads back here. */
export default function LearnedLink({ className }: { className?: string }) {
  const { t } = useTranslation()
  const { from, depth } = useNextPageState()
  return (
    <p className={className}>
      <Link
        to="/learned-words"
        state={{ from, depth, cardsDepth: 1 } satisfies PageLocationState}
        className={cn(TEXT_LINK, 'inline-flex items-center gap-0.5 text-brand hover:underline phone:-my-2 phone:min-h-11 phone:pr-3')}
      >
        {t('memorize.list.title')}
        <IconChevronRight aria-hidden className="h-4 w-4" />
      </Link>
    </p>
  )
}
