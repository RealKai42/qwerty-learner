import type { BackupMerge } from './useBackupMerge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'
import { useIsPhone } from '@/hooks/useIsPhone'
import { isEarlierName } from '@/utils/backup-folder/files'
import type { MergePreview } from '@/utils/db/data-export'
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
          <p className="text-[15px] font-medium text-foreground">{t('settings.data.confirm')}</p>
          <p className="mt-0.5 text-[13px] wrap-break-word text-muted-foreground">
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
          <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
            {pending.preview.newSavedWords > 0 && `${t('settings.data.newSavedWords', { total: pending.preview.newSavedWords })} `}
            {pending.preview.newKnownWords > 0 && `${t('settings.data.newKnownWords', { total: pending.preview.newKnownWords })} `}
            {pending.preview.newSentences > 0 && `${t('settings.data.newSentences', { total: pending.preview.newSentences })} `}
            {pending.preview.newArticles > 0 && `${t('settings.data.newArticles', { total: pending.preview.newArticles })} `}
            {pending.preview.customDicts.newDicts > 0 &&
              `${t('settings.data.newOwnDicts', { total: pending.preview.customDicts.newDicts })} `}
            {changedOwnWords > 0 && `${t('settings.data.changedOwnWords', { total: changedOwnWords })} `}
            {pending.preview.newClueRounds > 0 && `${t('settings.data.newClueRounds', { total: pending.preview.newClueRounds })} `}
            {pending.preview.newCards > 0 && `${t('settings.data.newCards', { total: pending.preview.newCards })} `}
            {t('settings.data.deletedComeBack')}
          </p>
          {pending.backups.some(({ state }) => state) && (
            <label className="mt-3 flex w-fit cursor-pointer items-center gap-2 text-sm text-secondary-foreground phone:min-h-11 phone:text-[15px]">
              <Checkbox checked={pending.isTakingState} onChange={(isTakingState) => setPending({ ...pending, isTakingState })} />
              {t(isPhone && pending.isTakingPlace ? 'phone.takeSettings' : 'settings.data.takeState')}
            </label>
          )}
          <div className="mt-4 flex gap-2">
            <Button type="button" onClick={onConfirm} disabled={isBusy}>
              {confirmLabel ?? t('settings.data.confirmImport')}
            </Button>
            <Button type="button" variant="outline" onClick={() => setPending(undefined)}>
              {t('settings.data.cancel')}
            </Button>
          </div>
        </div>
      )}
      {lastMerge && !pending && progress === undefined && (
        <div className="flex items-center justify-between gap-6 py-3 text-left">
          <p role="status" className="text-sm text-secondary-foreground">
            {lastMerge.addedCount > 0
              ? t('settings.data.imported', { total: lastMerge.addedCount.toLocaleString() })
              : t('settings.data.importedOther')}
            {lastMerge.addedSentenceCount > 0 &&
              ` ${t('settings.data.importedSentences', { total: lastMerge.addedSentenceCount.toLocaleString() })}`}
            {lastMerge.addedArticleCount > 0 &&
              ` ${t('settings.data.importedArticles', { total: lastMerge.addedArticleCount.toLocaleString() })}`}
          </p>
          <Button type="button" variant="outline" className="shrink-0" onClick={onUndo} disabled={isBusy}>
            {t('wordBook.undo')}
          </Button>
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
        <div key={name} className={`flex items-center gap-3 ${isTotal ? 'font-medium text-foreground' : ''}`}>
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
      <Progress label={label} value={progress} />
      <span className="w-10 text-right text-[13px] text-muted-foreground tabular-nums">{progress}%</span>
    </div>
  )
}
