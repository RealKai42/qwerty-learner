import { readBackupInfo } from '@/store/backupInfoAtom'
import { countRecords } from '@/utils/db/count'
import { exportDatabase } from '@/utils/db/data-export'

const WEEK = 7 * 86_400_000
const LOCK_NAME = 'qwerty-auto-download'

/**
 * Where the site can't save to a folder, the only place outside the browser is the folder of the downloads. With the
 * consent of the user, a backup goes there at most once a week, and only when there is something new.
 */
export async function downloadBackupIfDue(now = Date.now()) {
  const run = async () => {
    // Read again: another tab may just have done it.
    const { isAutoDownload, backupAt, backupCount } = readBackupInfo()
    // A time in the future comes from a wrong clock.
    if (!isAutoDownload || (backupAt !== undefined && backupAt <= now && now - backupAt < WEEK)) return
    const count = await countRecords()
    if (count === 0 || count === backupCount) return
    await exportDatabase(() => true)
  }
  try {
    await (navigator.locks ? navigator.locks.request(LOCK_NAME, run) : run())
  } catch (error) {
    // The records are in the browser as before, and the next chapter tries again.
    console.error('The automatic backup failed:', error)
  }
}
