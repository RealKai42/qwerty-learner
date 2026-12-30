import { LoadingUI } from '@/components/Loading'
import type { FC } from 'react'
import { useTranslation } from 'react-i18next'
import ErrorIcon from '~icons/ic/outline-error'

type LoadingWordUIProps = {
  className?: string
  isLoading: boolean
  hasError: boolean
  /** The dictionary was read, and no longer has the word. */
  isRemoved: boolean
}

export const LoadingWordUI: FC<LoadingWordUIProps> = ({ className, isLoading, hasError, isRemoved }) => {
  const { t } = useTranslation()
  if (isRemoved) return <span className={className}>{t('errorBook.removedWord')}</span>
  return (
    <div className={`${className}`}>
      {hasError ? (
        <div className="tooltip bg-transparent!" data-tip={t('errorBook.loadFailed')}>
          <ErrorIcon className="text-red-500" />
        </div>
      ) : (
        isLoading && <LoadingUI />
      )}
    </div>
  )
}
