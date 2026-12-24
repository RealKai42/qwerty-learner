import { ICON_BUTTON, OUTLINE_BUTTON, PANEL } from '@/components/ui/styles'
import { db } from '@/utils/db'
import { exportDatabase } from '@/utils/db/data-export'
import { useFailedWordCount } from '@/utils/db/saveFailure'
import { isStorageFailing, subscribeToStorageFailure } from '@/utils/safeStorage'
import { memo, useEffect, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import IconAlert from '~icons/tabler/alert-triangle'
import IconX from '~icons/tabler/x'

/** Says that the browser does not save the practice. The user can go on typing below it. */
function SaveFailureNotice() {
  const { t } = useTranslation()
  const failedWordCount = useFailedWordCount()
  const isPlaceLost = useSyncExternalStore(subscribeToStorageFailure, isStorageFailing)
  const [isClosed, setIsClosed] = useState(false)
  const [hasExportFailed, setHasExportFailed] = useState(false)

  const hasFailedWords = failedWordCount > 0
  // A full database can still be read. One that the browser blocks has nothing to export.
  const [canExport, setCanExport] = useState(false)
  useEffect(() => {
    if (!hasFailedWords) return
    db.wordRecords
      .limit(1)
      .count()
      .then(
        () => setCanExport(true),
        () => setCanExport(false),
      )
  }, [hasFailedWords])

  if (isClosed || (!hasFailedWords && !isPlaceLost)) return null

  const exportData = async () => {
    setHasExportFailed(false)
    try {
      await exportDatabase(() => true)
    } catch (error) {
      console.error('Export failed:', error)
      setHasExportFailed(true)
    }
  }

  return (
    // Above the results, which cover the page. Between the previous and the next word.
    <div className="pointer-events-none fixed inset-x-0 top-14 z-40 flex justify-center px-4">
      <div role="alert" className={`${PANEL} pointer-events-auto flex max-w-xl items-center gap-3 py-2.5 pl-4 pr-2`}>
        <IconAlert className="h-5 w-5 shrink-0 text-amber-500" aria-hidden />
        <div className="text-sm">
          <p className="font-medium text-gray-900 dark:text-gray-100">
            {hasFailedWords ? t('saveFailure.words', { total: failedWordCount }) : t('saveFailure.place')}
          </p>
          <p className="mt-0.5 text-gray-500 dark:text-gray-400">
            {t(hasExportFailed ? 'settings.data.exportFailed' : 'saveFailure.detail')}
          </p>
        </div>
        {canExport && (
          <button
            type="button"
            className={`${OUTLINE_BUTTON} shrink-0`}
            onClick={(e) => {
              // The next Space belongs to the word.
              e.currentTarget.blur()
              exportData()
            }}
          >
            {t('settings.data.exportButton')}
          </button>
        )}
        <button type="button" className={ICON_BUTTON} aria-label={t('common.close')} onClick={() => setIsClosed(true)}>
          <IconX className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

export default memo(SaveFailureNotice)
