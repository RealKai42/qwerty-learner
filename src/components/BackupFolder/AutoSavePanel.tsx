import MergeSection from './MergeSection'
import { hasSomethingNew, useBackupMerge } from './useBackupMerge'
import { SettingRow, SettingSwitch } from '@/components/ui/setting-row'
import { OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import { backupInfoAtom } from '@/store/backupInfoAtom'
import {
  connectFolder,
  disconnectFolder,
  folderStateAtom,
  isFolderSupported,
  pickFolder,
  readFolderBackups,
  resumeFolder,
  saveToFolder,
} from '@/utils/backup-folder'
import { downloadBackupIfDue } from '@/utils/backup-folder/autoDownload'
import { pickBackupFile, readBackup } from '@/utils/db/data-export'
import { useAtom, useAtomValue } from 'jotai'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

type Message = { text: string; isError?: boolean }

function Note({ message }: { message?: Message }) {
  if (!message) return null
  return (
    <p
      role={message.isError ? 'alert' : 'status'}
      className={`py-2 text-left text-sm wrap-break-word ${
        message.isError ? 'text-red-600 dark:text-red-400' : 'text-gray-600 dark:text-gray-300'
      }`}
    >
      {message.text}
    </p>
  )
}

/** Keeps the records in a folder of the user, in a browser that can do that. */
function FolderPanel({ isRestoring }: { isRestoring: boolean }) {
  const { t, i18n } = useTranslation()
  const { status, folderName, savedAt, isSaving } = useAtomValue(folderStateAtom)
  const merge = useBackupMerge('folder')
  const [isWorking, setIsWorking] = useState(false)
  const [message, setMessage] = useState<Message>()
  const isBusy = isWorking || merge.isBusy

  /** Runs one step, and says so when the folder does not take the file. */
  const run = async (step: () => Promise<Message | void>) => {
    setMessage(undefined)
    setIsWorking(true)
    try {
      setMessage((await step()) ?? undefined)
    } catch (error) {
      console.error('The folder failed:', error)
      const isDenied = (error as Partial<DOMException>).name === 'NotAllowedError'
      setMessage({ text: t(isDenied ? 'autoSave.denied' : 'autoSave.cannotWrite'), isError: true })
    } finally {
      setIsWorking(false)
    }
  }

  const connect = async (folder: FileSystemDirectoryHandle, key: string): Promise<Message> => {
    await connectFolder(folder)
    return { text: t(key, { folder: folder.name }) }
  }

  const onPick = () =>
    run(async () => {
      const folder = await pickFolder()
      if (!folder) return
      merge.setPending(undefined)
      // What was saved there before comes back first, so that the folder never has less than it had.
      const { backups, unreadableCount } = await readFolderBackups(folder)
      const skipped = unreadableCount > 0 ? ` ${t('autoSave.unreadable', { count: unreadableCount })}` : ''
      if (backups.length > 0) {
        const { preview } = await merge.offer(backups, folder.name, folder)
        if (hasSomethingNew(preview)) return skipped ? { text: skipped.trim() } : undefined
        merge.setPending(undefined)
      }
      const { text } = await connect(folder, backups.length > 0 ? 'autoSave.connectedSame' : 'autoSave.connectedEmpty')
      return { text: text + skipped }
    })

  const onConfirm = () =>
    run(async () => {
      const folder = merge.pending?.folder
      try {
        await merge.confirm()
      } catch (error) {
        console.error('Import failed:', error)
        return { text: t('settings.data.importFailed'), isError: true }
      }
      if (folder) return connect(folder, 'autoSave.connected')
    })

  const onUndo = () =>
    run(async () => {
      try {
        await merge.undo()
      } catch (error) {
        console.error('Undo failed:', error)
        return { text: t('settings.data.undoFailed'), isError: true }
      }
      // The file follows what is here.
      saveToFolder()
      return { text: t('settings.data.undone') }
    })

  const onResume = () =>
    run(async () => {
      if (!(await resumeFolder())) return { text: t('autoSave.denied'), isError: true }
    })

  const onStop = () =>
    run(async () => {
      await disconnectFolder()
      return { text: t('autoSave.stopped') }
    })

  const savedTime =
    savedAt === undefined
      ? undefined
      : new Date(savedAt).toLocaleString(i18n.language, {
          ...(new Date(savedAt).toDateString() === new Date().toDateString() ? {} : { month: 'long', day: 'numeric' }),
          hour: '2-digit',
          minute: '2-digit',
        })
  const folder = folderName ?? ''
  const description = {
    off: isRestoring ? (
      t('autoSave.restoreDescription')
    ) : (
      <>
        {t('autoSave.offDescription')}
        <span className="mt-1.5 block">{t('autoSave.howTo')}</span>
      </>
    ),
    on: isSaving ? t('autoSave.saving') : savedTime ? t('autoSave.savedAt', { time: savedTime }) : t('autoSave.notSavedYet'),
    paused: t('autoSave.pausedHint'),
    missing: t('autoSave.missing'),
    failed: t('autoSave.failed'),
  }[status]
  const label = {
    off: t(isRestoring ? 'autoSave.restoreLabel' : 'autoSave.label'),
    on: t('autoSave.on', { folder }),
    paused: t('autoSave.paused', { folder }),
    missing: t('autoSave.missingTitle', { folder }),
    failed: t('autoSave.failedTitle', { folder }),
  }[status]

  return (
    <>
      <SettingRow label={label} description={description}>
        <div className="flex shrink-0 gap-2">
          {status === 'paused' && (
            <button type="button" className={PRIMARY_BUTTON} onClick={onResume} disabled={isBusy}>
              {t('autoSave.resume')}
            </button>
          )}
          {status === 'failed' && (
            <button type="button" className={PRIMARY_BUTTON} onClick={() => run(saveToFolder)} disabled={isBusy}>
              {t('autoSave.retry')}
            </button>
          )}
          <button
            type="button"
            className={status === 'off' || status === 'missing' ? PRIMARY_BUTTON : OUTLINE_BUTTON}
            onClick={onPick}
            disabled={isBusy}
          >
            {t(status === 'off' ? 'autoSave.pick' : status === 'missing' ? 'autoSave.pickAgain' : 'autoSave.change')}
          </button>
          {status !== 'off' && (
            <button type="button" className={OUTLINE_BUTTON} onClick={onStop} disabled={isBusy}>
              {t('autoSave.stop')}
            </button>
          )}
        </div>
      </SettingRow>
      <MergeSection merge={merge} isBusy={isBusy} confirmLabel={t('autoSave.confirm')} onConfirm={onConfirm} onUndo={onUndo} />
      <Note message={message} />
    </>
  )
}

/** Brings the records of a backup file back. */
function FileRestore() {
  const { t } = useTranslation()
  const merge = useBackupMerge('file')
  const [message, setMessage] = useState<Message>()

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
  const act = async (step: () => Promise<unknown>, done: (result: unknown) => string | undefined, failed: string) => {
    setMessage(undefined)
    try {
      const text = done(await step())
      setMessage(text ? { text } : undefined)
      // The folder gets what the backup has brought.
      saveToFolder()
    } catch (error) {
      console.error(failed, error)
      setMessage({ text: t(failed), isError: true })
    }
  }

  return (
    <>
      <SettingRow label={t('autoSave.fromFile')} description={t('autoSave.fromFileDescription')}>
        <button type="button" className={`${OUTLINE_BUTTON} shrink-0`} onClick={() => pickBackupFile(onPickBackup)} disabled={merge.isBusy}>
          {t('settings.data.importButton')}
        </button>
      </SettingRow>
      <MergeSection
        merge={merge}
        isBusy={merge.isBusy}
        onConfirm={() =>
          act(
            merge.confirm,
            (result) => ((result as { undo?: unknown } | undefined)?.undo ? undefined : t('settings.data.nothingNew')),
            'settings.data.importFailed',
          )
        }
        onUndo={() => act(merge.undo, () => t('settings.data.undone'), 'settings.data.undoFailed')}
      />
      <Note message={message} />
    </>
  )
}

/** In the other browsers, a backup can only go to the folder of the downloads. */
function DownloadPanel() {
  const { t } = useTranslation()
  const [{ isAutoDownload }, setBackupInfo] = useAtom(backupInfoAtom)

  return (
    <SettingSwitch
      label={t('autoSave.download')}
      description={t('autoSave.downloadDescription')}
      checked={!!isAutoDownload}
      onChange={(checked) => {
        setBackupInfo({ isAutoDownload: checked })
        // The first one at once, while the browser still knows that the user has asked for it.
        if (checked) downloadBackupIfDue(true)
      }}
    />
  )
}

/** How the records get out of the browser by themselves. `hasRestore` adds the way back from a file, where no other one is near. */
export default function AutoSavePanel({ hasRestore = false }: { hasRestore?: boolean }) {
  if (!isFolderSupported()) {
    return (
      <>
        {hasRestore && <FileRestore />}
        <DownloadPanel />
      </>
    )
  }
  return (
    <>
      <FolderPanel isRestoring={hasRestore} />
      {hasRestore && <FileRestore />}
    </>
  )
}
