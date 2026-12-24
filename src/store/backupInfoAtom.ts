import { atom } from 'jotai'

/** What the site remembers about backups, for the settings and for the reminder on the results page. */
export type BackupInfo = {
  /** The time of the last backup, in milliseconds. */
  backupAt?: number
  /** How many practiced words and sentences it has. */
  backupCount?: number
  /** The reminder stays away until this time. */
  remindAfter?: number
}

const STORAGE_KEY = 'backupInfo'

/** The current value, which another tab may have changed. */
export function readBackupInfo(): BackupInfo {
  try {
    const { backupAt, backupCount, remindAfter } = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {}
    const toNumber = (value: unknown) => (typeof value === 'number' ? value : undefined)
    return { backupAt: toNumber(backupAt), backupCount: toNumber(backupCount), remindAfter: toNumber(remindAfter) }
  } catch {
    // The browser blocks the storage, or the value is broken.
    return {}
  }
}

const infoAtom = atom<BackupInfo>(readBackupInfo())

export const backupInfoAtom = atom(
  (get) => get(infoAtom),
  (_get, set, update: BackupInfo) => {
    const info = { ...readBackupInfo(), ...update }
    set(infoAtom, info)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(info))
    } catch {
      // Without storage the info lasts until the page is closed.
    }
  },
)
