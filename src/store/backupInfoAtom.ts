import { safeStorage } from '@/utils/safeStorage'
import { atom } from 'jotai'

/** What the site remembers about backups, for the settings and for the reminder on the results page. */
export type BackupInfo = {
  /** The time of the last backup, in milliseconds. */
  backupAt?: number
  /** How many practiced words and sentences it has. */
  backupCount?: number
  /** How many guessed words it has. Missing in one from before they were counted. */
  guessCount?: number
  /** The reminder stays away until this time. */
  remindAfter?: number
  /** Whether the site downloads a backup by itself from time to time, in a browser that can't save to a folder. */
  isAutoDownload?: boolean
}

const STORAGE_KEY = 'backupInfo'

/** The current value, which another tab may have changed. */
export function readBackupInfo(): BackupInfo {
  try {
    const { backupAt, backupCount, guessCount, remindAfter, isAutoDownload } = JSON.parse(safeStorage.getItem(STORAGE_KEY) ?? '{}') ?? {}
    const toNumber = (value: unknown) => (typeof value === 'number' ? value : undefined)
    return {
      backupAt: toNumber(backupAt),
      backupCount: toNumber(backupCount),
      guessCount: toNumber(guessCount),
      remindAfter: toNumber(remindAfter),
      isAutoDownload: isAutoDownload === true,
    }
  } catch {
    // The value is broken.
    return {}
  }
}

const infoAtom = atom<BackupInfo>(readBackupInfo())

export const backupInfoAtom = atom(
  (get) => get(infoAtom),
  (_get, set, update: BackupInfo) => {
    const info = { ...readBackupInfo(), ...update }
    set(infoAtom, info)
    safeStorage.setItem(STORAGE_KEY, JSON.stringify(info))
  },
)
