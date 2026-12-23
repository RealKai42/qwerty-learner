import SettingScroll from './SettingScroll'
import { SettingGroup, SettingRow } from '@/components/ui/setting-row'
import { DANGER_BUTTON, OUTLINE_BUTTON } from '@/components/ui/styles'
import type { Backup } from '@/utils/db/data-export'
import { countCurrentData, exportDatabase, importBackup, pickBackupFile, readBackup } from '@/utils/db/data-export'
import * as Progress from '@radix-ui/react-progress'
import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'

export default function DataSetting() {
  const { t } = useTranslation()
  const [isExporting, setIsExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState(0)

  const [isImporting, setIsImporting] = useState(false)
  const [importProgress, setImportProgress] = useState(0)

  const [pendingImport, setPendingImport] = useState<{ backup: Backup; current: Awaited<ReturnType<typeof countCurrentData>> }>()
  const [message, setMessage] = useState<{ text: string; isError: boolean }>()

  const onClickExport = async () => {
    setMessage(undefined)
    setExportProgress(0)
    setIsExporting(true)
    try {
      await exportDatabase(({ totalRows, completedRows }) => {
        if (totalRows) setExportProgress(Math.floor((completedRows / totalRows) * 100))
        return true
      })
      setExportProgress(100)
    } catch (error) {
      console.error('Export failed:', error)
      setExportProgress(0)
      setMessage({ text: t('settings.data.exportFailed'), isError: true })
    } finally {
      setIsExporting(false)
    }
  }

  const onPickBackup = async (file: File) => {
    setMessage(undefined)
    setImportProgress(0)
    setPendingImport(undefined)
    try {
      setPendingImport({ backup: await readBackup(file), current: await countCurrentData() })
    } catch (error) {
      console.error('Failed to read the backup:', error)
      setMessage({ text: t('settings.data.invalidFile', { file: file.name }), isError: true })
    }
  }

  const onConfirmImport = async () => {
    if (!pendingImport) return
    setPendingImport(undefined)
    setIsImporting(true)
    try {
      await importBackup(pendingImport.backup, ({ totalRows, completedRows }) => {
        if (totalRows) setImportProgress(Math.floor((completedRows / totalRows) * 100))
        return true
      })
      setImportProgress(100)
      setMessage({ text: t('settings.data.imported'), isError: false })
    } catch (error) {
      console.error('Import failed:', error)
      setImportProgress(0)
      setMessage({ text: t('settings.data.importFailed'), isError: true })
    } finally {
      setIsImporting(false)
    }
  }

  return (
    <SettingScroll>
      <SettingGroup title={t('settings.data.backup')}>
        <SettingRow label={t('settings.data.exportButton')} description={t('settings.data.exportDescription')}>
          <button type="button" className={`${OUTLINE_BUTTON} shrink-0`} onClick={onClickExport} disabled={isExporting}>
            {t('settings.data.exportButton')}
          </button>
        </SettingRow>
        {exportProgress > 0 && <ProgressRow label={t('settings.data.exportProgress')} progress={exportProgress} />}
        <SettingRow
          label={t('settings.data.importButton')}
          description={
            <Trans
              i18nKey="settings.data.importDescription"
              components={{ strong: <strong className="font-semibold text-red-600 dark:text-red-400" /> }}
            />
          }
        >
          <button
            type="button"
            className={`${OUTLINE_BUTTON} shrink-0`}
            onClick={() => pickBackupFile(onPickBackup)}
            disabled={isImporting}
          >
            {t('settings.data.importButton')}
          </button>
        </SettingRow>
        {(isImporting || importProgress > 0) && <ProgressRow label={t('settings.data.importProgress')} progress={importProgress} />}
        {pendingImport && (
          <div role="group" aria-label={t('settings.data.confirm', { file: pendingImport.backup.fileName })} className="py-4">
            <p className="break-words text-[15px] font-medium text-gray-900 dark:text-gray-100">
              {t('settings.data.confirm', { file: pendingImport.backup.fileName })}
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-gray-500 dark:text-gray-400">
              {t('settings.data.confirmRecords', {
                current: pendingImport.current.wordRecordCount,
                backup: pendingImport.backup.wordRecordCount,
              })}
              <br />
              {pendingImport.backup.wordBook
                ? t('settings.data.confirmWordBook', {
                    current: pendingImport.current.wordBookCount,
                    backup: pendingImport.backup.wordBook.length,
                  })
                : t('settings.data.confirmNoWordBook')}
              {/* Most people have none, and then there is nothing to say. */}
              {(pendingImport.current.knownWordCount > 0 || !!pendingImport.backup.knownWords?.length) && (
                <>
                  <br />
                  {pendingImport.backup.knownWords
                    ? t('settings.data.confirmKnownWords', {
                        current: pendingImport.current.knownWordCount,
                        backup: pendingImport.backup.knownWords.length,
                      })
                    : t('settings.data.confirmNoKnownWords')}
                </>
              )}
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" className={DANGER_BUTTON} onClick={onConfirmImport}>
                {t('settings.data.confirmImport')}
              </button>
              <button type="button" className={OUTLINE_BUTTON} onClick={() => setPendingImport(undefined)}>
                {t('settings.data.cancel')}
              </button>
            </div>
          </div>
        )}
      </SettingGroup>
      {message && (
        <p
          role={message.isError ? 'alert' : 'status'}
          className={`break-words text-left text-sm ${
            message.isError ? 'text-red-600 dark:text-red-400' : 'text-gray-600 dark:text-gray-300'
          }`}
        >
          {message.text}
        </p>
      )}
    </SettingScroll>
  )
}

function ProgressRow({ label, progress }: { label: string; progress: number }) {
  return (
    <div className="flex items-center gap-4 py-3">
      <Progress.Root aria-label={label} value={progress} className="h-1 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
        <Progress.Indicator className="h-full rounded-full bg-indigo-500 transition-all duration-500" style={{ width: `${progress}%` }} />
      </Progress.Root>
      <span className="w-10 text-right text-[13px] tabular-nums text-gray-500 dark:text-gray-400">{progress}%</span>
    </div>
  )
}
