import { folderDB } from '.'
import type { BackupInfo } from '@/store/backupInfoAtom'
import { readBackupInfo } from '@/store/backupInfoAtom'
import { countGuesses } from '@/store/clueGuessAtom'
import { countRecords } from '@/utils/db/count'
import { exportDatabase } from '@/utils/db/data-export'

const WEEK = 7 * 86_400_000
const LOCK_NAME = 'qwerty-auto-download'
const DOWNLOAD_KEY = 'download'

/**
 * Where the site can't save to a folder, the only place outside the browser is the folder of the downloads. With the
 * consent of the user, a backup goes there at most once a week, and only when there is something new. When the user has
 * just asked for it, only what the settings show counts.
 */
export async function downloadBackupIfDue(isAsked = false) {
  const run = async () => {
    // Not before the lock: what another tab has done while this one waited would be in the future.
    const now = Date.now()
    // Read again: another tab may just have done it.
    const info = readBackupInfo()
    // The storage of that tab gets here a moment later, and the lock can be faster. The database has no such delay.
    const download = isAsked ? undefined : ((await folderDB.folders.get(DOWNLOAD_KEY).catch(() => undefined)) as BackupInfo | undefined)
    // A time in the future comes from a wrong clock.
    const timeOf = ({ backupAt = 0 }: BackupInfo) => (backupAt <= now ? backupAt : 0)
    const last = download && timeOf(download) > timeOf(info) ? download : info
    if (!info.isAutoDownload || now - timeOf(last) < WEEK) return
    const count = await countRecords()
    const guessCount = countGuesses()
    if (count + guessCount === 0 || (count === last.backupCount && guessCount === (last.guessCount ?? 0))) return
    await folderDB.folders.put(await exportDatabase(() => true), DOWNLOAD_KEY)
  }
  try {
    await (navigator.locks ? navigator.locks.request(LOCK_NAME, run) : run())
  } catch (error) {
    // The records are in the browser as before, and the next chapter tries again.
    console.error('The automatic backup failed:', error)
  }
}
