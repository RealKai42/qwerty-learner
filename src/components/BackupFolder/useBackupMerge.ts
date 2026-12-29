import { useIsPhone } from '@/hooks/useIsPhone'
import { hasStartedOnPhoneAtom } from '@/store/phoneAtom'
import type { Backup, MergePreview, MergeResult } from '@/utils/db/data-export'
import { mergeBackups, previewBackups } from '@/utils/db/data-export'
import { atom, useAtom, useSetAtom } from 'jotai'
import { useState } from 'react'

/** The last merge, until the page is closed or refreshed. The settings can be closed in between. */
const lastMergeAtom = atom<{ result: MergeResult; source: MergeSource } | null>(null)

/** Each kind has its own place for the result, so that it shows once. */
export type MergeSource = 'folder' | 'file'

export type PendingMerge = {
  backups: Backup[]
  preview: MergePreview
  /** The settings of the backup, and the dictionary and the chapter in it. */
  isTakingState: boolean
  /** In a phone without records there is no other place to go on from, so the one of the backup needs no question. */
  isTakingPlace: boolean
  /** Where the backups are from: the name of the file or of the folder. */
  source: string
  /** The folder to save to after the merge. */
  folder?: FileSystemDirectoryHandle
}

export const hasSomethingNew = ({
  added,
  newSavedWords,
  newKnownWords,
  newSentences,
  newArticles,
  customDicts,
  newClueRounds,
  newCards,
}: MergePreview) =>
  added + newSavedWords + newKnownWords + newSentences + newArticles + countCustomDictChanges(customDicts) + newClueRounds + newCards > 0

export const countCustomDictChanges = ({ newDicts, changedDicts, newWords, changedWords }: MergePreview['customDicts']) =>
  newDicts + changedDicts + newWords + changedWords

/** The question before a merge, the merge, and taking it back. */
export function useBackupMerge(mergeSource: MergeSource) {
  const isPhone = useIsPhone()
  const setHasStartedOnPhone = useSetAtom(hasStartedOnPhoneAtom)
  const [pending, setPending] = useState<PendingMerge>()
  const [progress, setProgress] = useState<number>()
  const [isUndoing, setIsUndoing] = useState(false)
  const [last, setLastMerge] = useAtom(lastMergeAtom)
  const lastMerge = last?.source === mergeSource ? last.result : null

  /** Reads what the backups would bring, and asks the user. */
  const offer = async (backups: Backup[], source: string, folder?: FileSystemDirectoryHandle) => {
    const preview = await previewBackups(backups)
    // In a new browser, the user wants to go on where they were. A phone keeps its own size and sounds, unless asked.
    const offered: PendingMerge = {
      backups,
      preview,
      isTakingState: preview.isEmpty && !isPhone,
      isTakingPlace: preview.isEmpty,
      source,
      folder,
    }
    setPending(offered)
    return offered
  }

  /** Returns the result, or throws with all records as they were. */
  const confirm = async (): Promise<MergeResult | undefined> => {
    if (!pending) return undefined
    setPending(undefined)
    setProgress(0)
    try {
      const result = await mergeBackups(pending.backups, {
        isTakingPlace: pending.isTakingState || (isPhone && pending.isTakingPlace),
        isTakingSettings: pending.isTakingState,
        onProgress: (value) => setProgress(Math.floor(value * 100)),
      })
      // The merge before this one can still be undone when this one has changed nothing.
      if (result.undo) setLastMerge({ result, source: mergeSource })
      // Who brings records along knows the site already.
      if (isPhone) setHasStartedOnPhone(true)
      return result
    } finally {
      setProgress(undefined)
    }
  }

  const undo = async () => {
    setIsUndoing(true)
    try {
      await lastMerge?.undo?.()
      setLastMerge(null)
    } finally {
      setIsUndoing(false)
    }
  }

  return { pending, setPending, progress, isUndoing, lastMerge, offer, confirm, undo, isBusy: progress !== undefined || isUndoing }
}

export type BackupMerge = ReturnType<typeof useBackupMerge>
