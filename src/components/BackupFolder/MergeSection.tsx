import type { BackupMerge } from './useBackupMerge'
import { OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import { useIsPhone } from '@/hooks/useIsPhone'
import { isEarlierName } from '@/utils/backup-folder/files'
import type { MergePreview } from '@/utils/db/data-export'
import * as Progress from '@radix-ui/react-progress'
import { useTranslation } from 'react-i18next'

/** The buttons of the question are below the edge of the settings otherwise. */
const scrollIntoView = (element: HTMLElement | null) => element?.scrollIntoView({ block: 'end' })

type Props = {
  merge: BackupMerge
  isBusy: boolean
  confirmLabel?: string
  onConfirm: () => void
  onUndo: () => void
}

/** The question before a merge, its progress, and the result with a way back. */
/** The earlier versions that the site keeps beside a file do not count as backups of their own. */
const countFiles = (backups: { fileName: string }[]) => backups.filter(({ fileName }) => !isEarlierName(fileName)).length || backups.length

export default function MergeSection({ merge, isBusy, confirmLabel, onConfirm, onUndo }: Props) {
  const { t, i18n } = useTranslation()
  const isPhone = useIsPhone()
  const { pending, setPending, progress, lastMerge } = merge
  const newest = pending && Math.max(...pending.backups.map(({ exportedAt }) => exportedAt ?? 0))
  const ownDicts = pending?.preview.customDicts
  const changedOwnWords = ownDicts ? ownDicts.changedDicts + ownDicts.newWords + ownDicts.changedWords : 0

  return (
    <>
      {progress !== undefined && <ProgressRow label={t('settings.data.importProgress')} progress={progress} />}
      {pending && (
        <div ref={scrollIntoView} role="group" aria-label={t('settings.data.confirm')} className="scroll-mb-6 py-4 text-left">
          <p className="text-[15px] font-medium text-gray-900 dark:text-gray-100">{t('settings.data.confirm')}</p>
          <p className="mt-0.5 text-[13px] wrap-break-word text-gray-500 dark:text-gray-400">
            {pending.folder
              ? t('autoSave.foundInFolder', { folder: pending.source, count: countFiles(pending.backups) })
              : newest
                ? t('settings.data.confirmFile', {
                    file: pending.source,
                    date: new Date(newest).toLocaleDateString(i18n.language, { dateStyle: 'long' }),
                  })
                : pending.source}
          </p>
          {/* Without any words, all of it would be zero. */}
          {(pending.preview.current > 0 || pending.preview.backup > 0) && <MergeTable preview={pending.preview} />}
          <p className="mt-3 text-[13px] leading-relaxed text-gray-500 dark:text-gray-400">
            {pending.preview.newSavedWords > 0 && `${t('settings.data.newSavedWords', { total: pending.preview.newSavedWords })} `}
            {pending.preview.newKnownWords > 0 && `${t('settings.data.newKnownWords', { total: pending.preview.newKnownWords })} `}
            {pending.preview.newSentences > 0 && `${t('settings.data.newSentences', { total: pending.preview.newSentences })} `}
            {pending.preview.newArticles > 0 && `${t('settings.data.newArticles', { total: pending.preview.newArticles })} `}
            {pending.preview.customDicts.newDicts > 0 &&
              `${t('settings.data.newOwnDicts', { total: pending.preview.customDicts.newDicts })} `}
            {changedOwnWords > 0 && `${t('settings.data.changedOwnWords', { total: changedOwnWords })} `}
            {t('settings.data.deletedComeBack')}
          </p>
          {pending.backups.some(({ state }) => state) && (
            <label className="mt-3 flex w-fit cursor-pointer items-center gap-2 text-sm text-gray-700 dark:text-gray-200 phone:min-h-11 phone:text-[15px]">
              <input
                type="checkbox"
                className="h-4 w-4 accent-indigo-600"
                checked={pending.isTakingState}
                onChange={(event) => setPending({ ...pending, isTakingState: event.target.checked })}
              />
              {t(isPhone && pending.isTakingPlace ? 'phone.takeSettings' : 'settings.data.takeState')}
            </label>
          )}
          <div className="mt-4 flex gap-2">
            <button type="button" className={PRIMARY_BUTTON} onClick={onConfirm} disabled={isBusy}>
              {confirmLabel ?? t('settings.data.confirmImport')}
            </button>
            <button type="button" className={OUTLINE_BUTTON} onClick={() => setPending(undefined)}>
              {t('settings.data.cancel')}
            </button>
          </div>
        </div>
      )}
      {lastMerge && !pending && progress === undefined && (
        <div className="flex items-center justify-between gap-6 py-3 text-left">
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
    </>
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

export function ProgressRow({ label, progress }: { label: string; progress: number }) {
  return (
    <div className="flex items-center gap-4 py-3">
      <Progress.Root aria-label={label} value={progress} className="h-1 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
        <Progress.Indicator className="h-full rounded-full bg-indigo-500 transition-all duration-500" style={{ width: `${progress}%` }} />
      </Progress.Root>
      <span className="w-10 text-right text-[13px] text-gray-500 tabular-nums dark:text-gray-400">{progress}%</span>
    </div>
  )
}
