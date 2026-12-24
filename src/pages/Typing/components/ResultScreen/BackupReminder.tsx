import { chooseInvite, daysBetween } from '@/components/Donation/rules'
import { readHistory } from '@/components/Donation/store'
import { OUTLINE_BUTTON, TEXT_LINK } from '@/components/ui/styles'
import type { BackupInfo } from '@/store/backupInfoAtom'
import { backupInfoAtom, readBackupInfo } from '@/store/backupInfoAtom'
import { countRecords } from '@/utils/db/count'
import { exportDatabase } from '@/utils/db/data-export'
import dayjs from 'dayjs'
import { useSetAtom } from 'jotai'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconCircleCheck from '~icons/tabler/circle-check'
import IconDeviceFloppy from '~icons/tabler/device-floppy'

/** With fewer records there is little to lose. */
const MIN_RECORDS = 200
/** After a backup, the reminder comes back when both are reached. */
const DAYS_AFTER_BACKUP = 14
const RECORDS_AFTER_BACKUP = 500
const DAYS_AFTER_LATER = 30

/** Chrome and others name Safari too. */
const IS_SAFARI = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent)

function isBackupDue(count: number, { backupAt, backupCount = 0, remindAfter }: BackupInfo, now: number): boolean {
  if (count < MIN_RECORDS || (remindAfter !== undefined && now < remindAfter)) return false
  return backupAt === undefined || (daysBetween(backupAt, now) >= DAYS_AFTER_BACKUP && count - backupCount >= RECORDS_AFTER_BACKUP)
}

/** Whether the donation rules allow an invitation before the end of this day, or one was shown today. */
function isInvitationDay(history: Parameters<typeof chooseInvite>[2], now: number): boolean {
  if (history.lastShownAt !== undefined && daysBetween(history.lastShownAt, now) === 0) return true
  // With the most practice possible, only the time since the last invitation or donation can still prevent one.
  const stats = { chapters: Number.MAX_SAFE_INTEGER, words: 0, sentences: 0, practiceDays: 0, streak: 0 }
  const chapter = { words: 1, practicedWords: 1, wrongWords: 0, accuracy: 100, wpm: 0 }
  const decision = chooseInvite(stats, chapter, history, dayjs(now).endOf('day').valueOf())
  return !('reason' in decision) || !['muted', 'supported', 'interval'].includes(decision.reason)
}

/** One quiet line below the results. It never comes on a day that can have an invitation to donate. */
export default function BackupReminder({ className = 'mt-6 justify-center pr-4' }: { className?: string }) {
  const { t } = useTranslation()
  const setBackupInfo = useSetAtom(backupInfoAtom)
  const [count, setCount] = useState<number>()
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle')

  useEffect(() => {
    let isGone = false
    const now = Date.now()
    if (isInvitationDay(readHistory(), now)) return
    countRecords()
      .then((total) => {
        if (!isGone && isBackupDue(total, readBackupInfo(), now)) setCount(total)
      })
      .catch(() => undefined)
    return () => {
      isGone = true
    }
  }, [])

  if (count === undefined) return null

  const save = async () => {
    setStatus('saving')
    try {
      await exportDatabase(() => true)
      setStatus('saved')
    } catch (error) {
      console.error('Export failed:', error)
      setStatus('failed')
    }
  }

  const Icon = status === 'saved' ? IconCircleCheck : IconDeviceFloppy
  return (
    <div role="status" className={`flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-gray-500 dark:text-gray-400 ${className}`}>
      <Icon className="h-[18px] w-[18px] shrink-0" />
      <span>
        {status === 'saved'
          ? t('result.backupDone')
          : status === 'failed'
          ? t('settings.data.exportFailed')
          : t(IS_SAFARI ? 'result.backupReminderSafari' : 'result.backupReminder', { total: count.toLocaleString() })}
      </span>
      {status !== 'saved' && (
        <>
          <button
            type="button"
            className={OUTLINE_BUTTON}
            disabled={status === 'saving'}
            onClick={(event) => {
              // Enter still goes to the next chapter.
              event.currentTarget.blur()
              save()
            }}
          >
            {t('settings.data.exportButton')}
          </button>
          <button
            type="button"
            className={TEXT_LINK}
            onClick={() => {
              setBackupInfo({ remindAfter: dayjs().add(DAYS_AFTER_LATER, 'day').valueOf() })
              setCount(undefined)
            }}
          >
            {t('result.backupLater')}
          </button>
        </>
      )}
    </div>
  )
}
