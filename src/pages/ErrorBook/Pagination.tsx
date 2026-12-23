import { ICON_BUTTON } from '@/components/ui/styles'
import type { FC } from 'react'
import { useTranslation } from 'react-i18next'
import IconPrev from '~icons/tabler/chevron-left'
import IconNext from '~icons/tabler/chevron-right'

type IPaginationProps = {
  className?: string
  page: number
  setPage: (page: number) => void
  totalPages: number
}

export const ITEM_PER_PAGE = 20

const Pagination: FC<IPaginationProps> = ({ className = '', page, setPage, totalPages }) => {
  const { t } = useTranslation()
  return (
    <nav
      aria-label={t('wordBook.pagination')}
      className={`flex items-center justify-center gap-2 text-sm tabular-nums text-gray-600 dark:text-gray-300 ${className}`}
    >
      <button
        type="button"
        aria-label={t('wordBook.previousPage')}
        className={ICON_BUTTON}
        disabled={page <= 1}
        onClick={() => setPage(page - 1)}
      >
        <IconPrev />
      </button>
      <span>{`${page} / ${totalPages}`}</span>
      <button
        type="button"
        aria-label={t('wordBook.nextPage')}
        className={ICON_BUTTON}
        disabled={page >= totalPages}
        onClick={() => setPage(page + 1)}
      >
        <IconNext />
      </button>
    </nav>
  )
}

export default Pagination
