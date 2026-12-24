import SettingScroll from './SettingScroll'
import { SettingGroup, SettingRow } from '@/components/ui/setting-row'
import { OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import { backupInfoAtom } from '@/store/backupInfoAtom'
import { countRecords } from '@/utils/db/count'
import type { Backup, MergePreview, MergeResult } from '@/utils/db/data-export'
import { exportDatabase, mergeBackup, pickBackupFile, previewMerge, readBackup } from '@/utils/db/data-export'
import { orFallback } from '@/utils/db/word-book'
import * as Progress from '@radix-ui/react-progress'
import dayjs from 'dayjs'
import { useLiveQuery } from 'dexie-react-hooks'
import { atom, useAtom, useAtomValue } from 'jotai'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconCircleCheck from '~icons/tabler/circle-check'
import IconDatabase from '~icons/tabler/database'

/** The last merge, until the page is closed or refreshed. The settings can be closed in between. */
const lastMergeAtom = atom<MergeResult | null>(null)

/** The buttons of the question are below the edge of the settings otherwise. */
const scrollIntoView = (element: HTMLElement | null) => element?.scrollIntoView({ block: 'end' })

export default function DataSetting() {
  const { t, i18n } = useTranslation()
  const recordCount = useLiveQuery(() => orFallback(countRecords, 0), [])
  const { backupAt } = useAtomValue(backupInfoAtom)

  const [exportProgress, setExportProgress] = useState<number>()
  const [importProgress, setImportProgress] = useState<number>()
  const [isUndoing, setIsUndoing] = useState(false)
  const isBusy = exportProgress !== undefined || importProgress !== undefined || isUndoing

  const [pending, setPending] = useState<{ backup: Backup; preview: MergePreview; isTakingState: boolean }>()
  const [lastMerge, setLastMerge] = useAtom(lastMergeAtom)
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
    setPending(undefined)
    try {
      const backup = await readBackup(file)
      const preview = await previewMerge(backup)
      // In a new browser, the user wants to go on where they were.
      setPending({ backup, preview, isTakingState: preview.isEmpty })
    } catch (error) {
      console.error('Failed to read the backup:', error)
      setMessage({ text: t('settings.data.invalidFile', { file: file.name }), isError: true })
    }
  }

  const onConfirmImport = async () => {
    if (!pending) return
    setPending(undefined)
    setImportProgress(0)
    try {
      const result = await mergeBackup(pending.backup, {
        isTakingState: pending.isTakingState,
        onProgress: (progress) => setImportProgress(Math.floor(progress * 100)),
      })
      // The merge before this one can still be undone when this one has changed nothing.
      if (result.undo) setLastMerge(result)
      else setMessage({ text: t('settings.data.nothingNew'), isError: false })
    } catch (error) {
      console.error('Import failed:', error)
      setMessage({ text: t('settings.data.importFailed'), isError: true })
    } finally {
      setImportProgress(undefined)
    }
  }

  const onUndo = async () => {
    setMessage(undefined)
    setIsUndoing(true)
    try {
      await lastMerge?.undo?.()
      setLastMerge(null)
      setMessage({ text: t('settings.data.undone'), isError: false })
    } catch (error) {
      console.error('Undo failed:', error)
      setMessage({ text: t('settings.data.undoFailed'), isError: true })
    } finally {
      setIsUndoing(false)
    }
  }

  const backupDays = backupAt === undefined ? undefined : dayjs().startOf('day').diff(dayjs(backupAt).startOf('day'), 'day')
  const StatusIcon = backupDays === undefined ? IconDatabase : IconCircleCheck

  return (
    <SettingScroll>
      <div className="flex w-full items-center gap-3 rounded-xl bg-gray-50 px-4 py-3 text-left dark:bg-gray-700/50">
        <StatusIcon className="h-6 w-6 shrink-0 text-indigo-500 dark:text-indigo-300" />
        <div>
          <p className="h-6 text-[15px] font-medium text-gray-900 dark:text-gray-100">
            {recordCount !== undefined && t('settings.data.recordCount', { total: recordCount.toLocaleString() })}
          </p>
          <p className="text-[13px] text-gray-500 dark:text-gray-400">
            {t('settings.data.onlyHere')} ·{' '}
            {backupDays === undefined
              ? t('settings.data.neverBackedUp')
              : backupDays <= 0
              ? t('settings.data.backedUpToday')
              : t('settings.data.backedUpAgo', { days: backupDays })}
          </p>
        </div>
      </div>
      <SettingGroup title={t('settings.data.backup')}>
        <SettingRow label={t('settings.data.exportLabel')} description={t('settings.data.exportDescription')}>
          <button type="button" className={`${OUTLINE_BUTTON} shrink-0`} onClick={onClickExport} disabled={isBusy}>
            {t('settings.data.exportButton')}
          </button>
        </SettingRow>
        {exportProgress !== undefined && <ProgressRow label={t('settings.data.exportProgress')} progress={exportProgress} />}
        <SettingRow label={t('settings.data.importLabel')} description={t('settings.data.importDescription')}>
          <button type="button" className={`${OUTLINE_BUTTON} shrink-0`} onClick={() => pickBackupFile(onPickBackup)} disabled={isBusy}>
            {t('settings.data.importButton')}
          </button>
        </SettingRow>
        {importProgress !== undefined && <ProgressRow label={t('settings.data.importProgress')} progress={importProgress} />}
        {pending && (
          <div ref={scrollIntoView} role="group" aria-label={t('settings.data.confirm')} className="scroll-mb-6 py-4">
            <p className="text-[15px] font-medium text-gray-900 dark:text-gray-100">{t('settings.data.confirm')}</p>
            <p className="mt-0.5 break-words text-[13px] text-gray-500 dark:text-gray-400">
              {pending.backup.exportedAt === undefined
                ? pending.backup.fileName
                : t('settings.data.confirmFile', {
                    file: pending.backup.fileName,
                    date: new Date(pending.backup.exportedAt).toLocaleDateString(i18n.language, { dateStyle: 'long' }),
                  })}
            </p>
            {/* Without any words, all of it would be zero. */}
            {(pending.preview.current > 0 || pending.preview.backup > 0) && <MergeTable preview={pending.preview} />}
            <p className="mt-3 text-[13px] leading-relaxed text-gray-500 dark:text-gray-400">
              {pending.preview.newSavedWords > 0 && `${t('settings.data.newSavedWords', { total: pending.preview.newSavedWords })} `}
              {pending.preview.newKnownWords > 0 && `${t('settings.data.newKnownWords', { total: pending.preview.newKnownWords })} `}
              {pending.preview.newSentences > 0 && `${t('settings.data.newSentences', { total: pending.preview.newSentences })} `}
              {pending.preview.newArticles > 0 && `${t('settings.data.newArticles', { total: pending.preview.newArticles })} `}
              {t('settings.data.deletedComeBack')}
            </p>
            {pending.backup.state && (
              <label className="mt-3 flex w-fit cursor-pointer items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-indigo-600"
                  checked={pending.isTakingState}
                  onChange={(event) => setPending({ ...pending, isTakingState: event.target.checked })}
                />
                {t('settings.data.takeState')}
              </label>
            )}
            <div className="mt-4 flex gap-2">
              <button type="button" className={PRIMARY_BUTTON} onClick={onConfirmImport} disabled={isBusy}>
                {t('settings.data.confirmImport')}
              </button>
              <button type="button" className={OUTLINE_BUTTON} onClick={() => setPending(undefined)}>
                {t('settings.data.cancel')}
              </button>
            </div>
          </div>
        )}
        {lastMerge && !pending && importProgress === undefined && (
          <div className="flex items-center justify-between gap-6 py-3">
            <p role="status" className="text-sm text-gray-700 dark:text-gray-200">
              {lastMerge.addedCount > 0
                ? t('settings.data.imported', { total: lastMerge.addedCount.toLocaleString() })
                : t('settings.data.importedOther')}
              {lastMerge.addedSentenceCount > 0 &&
                ` ${t('settings.data.importedSentences', { total: lastMerge.addedSentenceCount.toLocaleString() })}`}
              {lastMerge.addedArticleCount > 0 &&
                ` ${t('settings.data.importedArticles', { total: lastMerge.addedArticleCount.toLocaleString() })}`}
            </p>
            <button type="button" className={`${OUTLINE_BUTTON} shrink-0`} onClick={onUndo} disabled={isBusy}>
              {t('wordBook.undo')}
            </button>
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

/** How the records of both sides come together. */
function MergeTable({ preview: { current, backup, added } }: { preview: MergePreview }) {
  const { t } = useTranslation()
  const total = current + added
  const rows = [
    { name: t('settings.data.current'), count: current },
    { name: t('settings.data.inBackup'), count: backup },
    { name: t('settings.data.shared'), count: backup - added },
    { name: t('settings.data.merged'), count: total, isTotal: true },
  ]
  return (
    <dl className="mt-3 space-y-1.5 text-sm">
      {rows.map(({ name, count, isTotal }) => (
        <div key={name} className={`flex items-center gap-3 ${isTotal ? 'font-medium text-gray-900 dark:text-gray-100' : ''}`}>
          <dt className="w-24 shrink-0">{name}</dt>
          <dd className="flex flex-1 items-center gap-3">
            <span aria-hidden="true" className="h-1.5 flex-1">
              <span
                className={`block h-full rounded-full ${isTotal ? 'bg-indigo-500' : 'bg-indigo-200 dark:bg-indigo-400/40'}`}
                style={{ width: `${total === 0 ? 0 : (count / total) * 100}%` }}
              />
            </span>
            <span className="w-24 text-right tabular-nums">{t('settings.data.records', { total: count.toLocaleString() })}</span>
          </dd>
        </div>
      ))}
    </dl>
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
