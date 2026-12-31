import SettingScroll from './SettingScroll'
import AutoSavePanel from '@/components/BackupFolder/AutoSavePanel'
import MergeSection, { ProgressRow } from '@/components/BackupFolder/MergeSection'
import { useBackupMerge } from '@/components/BackupFolder/useBackupMerge'
import { Button } from '@/components/ui/button'
import { SettingGroup, SettingRow } from '@/components/ui/setting-row'
import { useIsPhone } from '@/hooks/useIsPhone'
import { backupInfoAtom } from '@/store/backupInfoAtom'
import { folderStateAtom, saveToFolder } from '@/utils/backup-folder'
import { countRecords } from '@/utils/db/count'
import { exportDatabase, pickBackupFile, readBackup } from '@/utils/db/data-export'
import { orFallback } from '@/utils/db/word-book'
import dayjs from 'dayjs'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAtomValue } from 'jotai'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconCircleCheck from '~icons/tabler/circle-check'
import IconDatabase from '~icons/tabler/database'

export default function DataSetting() {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const recordCount = useLiveQuery(() => orFallback(countRecords, 0), [])
  const { backupAt } = useAtomValue(backupInfoAtom)
  const folder = useAtomValue(folderStateAtom)

  const [exportProgress, setExportProgress] = useState<number>()
  const merge = useBackupMerge('file')
  const isBusy = exportProgress !== undefined || merge.isBusy
  const [message, setMessage] = useState<{ text: string; isError: boolean }>()

  const onClickExport = async () => {
    setMessage(undefined)
    setExportProgress(0)
    try {
      await exportDatabase(({ totalRows, completedRows }) => {
        if (totalRows) setExportProgress(Math.floor((completedRows / totalRows) * 100))
        return true
      })
      setMessage({ text: t('settings.data.exported'), isError: false })
    } catch (error) {
      console.error('Export failed:', error)
      setMessage({ text: t('settings.data.exportFailed'), isError: true })
    } finally {
      setExportProgress(undefined)
    }
  }

  const onPickBackup = async (file: File) => {
    setMessage(undefined)
    merge.setPending(undefined)
    try {
      await merge.offer([await readBackup(file)], file.name)
    } catch (error) {
      console.error('Failed to read the backup:', error)
      setMessage({ text: t('settings.data.invalidFile', { file: file.name }), isError: true })
    }
  }

  const onConfirmImport = async () => {
    try {
      const result = await merge.confirm()
      if (result && !result.undo) setMessage({ text: t('settings.data.nothingNew'), isError: false })
      // The folder gets what the backup has brought.
      saveToFolder()
    } catch (error) {
      console.error('Import failed:', error)
      setMessage({ text: t('settings.data.importFailed'), isError: true })
    }
  }

  const onUndo = async () => {
    setMessage(undefined)
    try {
      await merge.undo()
      setMessage({ text: t('settings.data.undone'), isError: false })
      saveToFolder()
    } catch (error) {
      console.error('Undo failed:', error)
      setMessage({ text: t('settings.data.undoFailed'), isError: true })
    }
  }

  const backupDays = backupAt === undefined ? undefined : dayjs().startOf('day').diff(dayjs(backupAt).startOf('day'), 'day')
  const StatusIcon = backupDays === undefined && folder.status !== 'on' ? IconDatabase : IconCircleCheck

  const autoSave = (
    <SettingGroup title={t('autoSave.title')}>
      <AutoSavePanel />
    </SettingGroup>
  )

  return (
    <SettingScroll>
      <div className="flex w-full items-center gap-3 rounded-xl bg-muted/60 px-4 py-3 text-left">
        <StatusIcon className="h-6 w-6 shrink-0 text-brand" />
        <div>
          <p className="h-6 text-[15px] font-medium text-foreground">
            {recordCount !== undefined && t('settings.data.recordCount', { total: recordCount.toLocaleString() })}
          </p>
          <p className="text-[13px] text-muted-foreground">
            {folder.status === 'on'
              ? t('autoSave.on', { folder: folder.folderName })
              : `${t('settings.data.onlyHere')}${t('common.comma')}${
                  backupDays === undefined
                    ? t('settings.data.neverBackedUp')
                    : backupDays <= 0
                      ? t('settings.data.backedUpToday')
                      : t('settings.data.backedUpAgo', { days: backupDays })
                }`}
          </p>
        </div>
      </div>
      {!isPhone && autoSave}
      <SettingGroup title={t('settings.data.backup')}>
        <SettingRow label={t('settings.data.exportLabel')} description={t('settings.data.exportDescription')}>
          <Button type="button" variant="outline" className="shrink-0" onClick={onClickExport} disabled={isBusy}>
            {t('settings.data.exportButton')}
          </Button>
        </SettingRow>
        {exportProgress !== undefined && <ProgressRow label={t('settings.data.exportProgress')} progress={exportProgress} />}
        <SettingRow label={t('settings.data.importLabel')} description={t('settings.data.importDescription')}>
          <Button type="button" variant="outline" className="shrink-0" onClick={() => pickBackupFile(onPickBackup)} disabled={isBusy}>
            {t('settings.data.importButton')}
          </Button>
        </SettingRow>
        <MergeSection merge={merge} isBusy={isBusy} onConfirm={onConfirmImport} onUndo={onUndo} />
      </SettingGroup>
      {message && (
        <p
          role={message.isError ? 'alert' : 'status'}
          className={`text-left text-sm wrap-break-word ${message.isError ? 'text-destructive' : 'text-secondary-foreground'}`}
        >
          {message.text}
        </p>
      )}
      {/* A new phone comes here for a backup, which has to be in view. */}
      {isPhone && autoSave}
    </SettingScroll>
  )
}
