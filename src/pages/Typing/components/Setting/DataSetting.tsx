import SettingScroll from './SettingScroll'
import styles from './index.module.css'
import type { ExportProgress, ImportProgress } from '@/utils/db/data-export'
import { exportDatabase, importDatabase } from '@/utils/db/data-export'
import * as Progress from '@radix-ui/react-progress'
import { useCallback, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'

export default function DataSetting() {
  const { t } = useTranslation()
  const [isExporting, setIsExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState(0)

  const [isImporting, setIsImporting] = useState(false)
  const [importProgress, setImportProgress] = useState(0)

  const exportProgressCallback = useCallback(({ totalRows, completedRows, done }: ExportProgress) => {
    if (done) {
      setIsExporting(false)
      setExportProgress(100)
      return true
    }
    if (totalRows) {
      setExportProgress(Math.floor((completedRows / totalRows) * 100))
    }

    return true
  }, [])

  const onClickExport = useCallback(() => {
    setExportProgress(0)
    setIsExporting(true)
    exportDatabase(exportProgressCallback)
  }, [exportProgressCallback])

  const importProgressCallback = useCallback(({ totalRows, completedRows, done }: ImportProgress) => {
    if (done) {
      setIsImporting(false)
      setImportProgress(100)
      return true
    }
    if (totalRows) {
      setImportProgress(Math.floor((completedRows / totalRows) * 100))
    }

    return true
  }, [])

  const onStartImport = useCallback(() => {
    setImportProgress(0)
    setIsImporting(true)
  }, [])

  const onClickImport = useCallback(() => {
    importDatabase(onStartImport, importProgressCallback)
  }, [importProgressCallback, onStartImport])

  return (
    <SettingScroll>
      <div className={styles.tabContent}>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>{t('settings.data.export')}</span>
          <span className={styles.sectionDescription}>
            <Trans i18nKey="settings.data.exportDescription" components={{ strong: <strong /> }} />
          </span>
          <span className="pl-4 text-left text-sm font-bold leading-tight text-red-500">{t('settings.data.exportWarning')}</span>
          <div className="flex h-3 w-full items-center justify-start px-5">
            <Progress.Root
              className="translate-z-0 relative h-2 w-11/12 transform  overflow-hidden rounded-full bg-gray-200"
              value={exportProgress}
            >
              <Progress.Indicator
                className="cubic-bezier(0.65, 0, 0.35, 1) h-full w-full bg-indigo-400 transition-transform duration-500 ease-out"
                style={{ transform: `translateX(-${100 - exportProgress}%)` }}
              />
            </Progress.Root>
            <span className="ml-4 w-10 text-xs font-normal text-gray-600">{`${exportProgress}%`}</span>
          </div>

          <button
            className="my-btn-primary ml-4 disabled:bg-gray-300"
            type="button"
            onClick={onClickExport}
            disabled={isExporting}
            title={t('settings.data.exportButton')}
          >
            {t('settings.data.exportButton')}
          </button>
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>{t('settings.data.import')}</span>
          <span className={styles.sectionDescription}>
            <Trans
              i18nKey="settings.data.importDescription"
              components={{ strong: <strong className="text-sm font-bold text-red-500" /> }}
            />
          </span>

          <div className="flex h-3 w-full items-center justify-start px-5">
            <Progress.Root
              className="translate-z-0 relative h-2 w-11/12 transform  overflow-hidden rounded-full bg-gray-200"
              value={importProgress}
            >
              <Progress.Indicator
                className="cubic-bezier(0.65, 0, 0.35, 1) h-full w-full bg-indigo-400 transition-transform duration-500 ease-out"
                style={{ transform: `translateX(-${100 - importProgress}%)` }}
              />
            </Progress.Root>
            <span className="ml-4 w-10 text-xs font-normal text-gray-600">{`${importProgress}%`}</span>
          </div>

          <button
            className="my-btn-primary ml-4 disabled:bg-gray-300"
            type="button"
            onClick={onClickImport}
            disabled={isImporting}
            title={t('settings.data.importButton')}
          >
            {t('settings.data.importButton')}
          </button>
        </div>
      </div>
    </SettingScroll>
  )
}
