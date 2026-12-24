import type { Amount } from './amounts'
import type { DonationHistory, InviteScene, PracticeStats } from './rules'
import { EMPTY_HISTORY } from './rules'
import { DONATE_DATE } from '@/constants'
import type { DonationSource } from '@/utils'
import { safeStorage } from '@/utils/safeStorage'
import dayjs from 'dayjs'
import { atom } from 'jotai'

const STORAGE_KEY = 'donation'

export function readHistory(): DonationHistory {
  try {
    const saved = safeStorage.getItem(STORAGE_KEY)
    if (saved) return { ...EMPTY_HISTORY, ...JSON.parse(saved) }
    // People who donated before this version are supporters too.
    const donateDate = safeStorage.getItem(DONATE_DATE)
    if (donateDate && dayjs(donateDate).isValid()) return { ...EMPTY_HISTORY, supports: [{ at: dayjs(donateDate).valueOf() }] }
  } catch {
    // The value is broken.
  }
  return EMPTY_HISTORY
}

const historyAtom = atom<DonationHistory>(readHistory())

export const donationHistoryAtom = atom(
  (get) => get(historyAtom),
  (get, set, update: (old: DonationHistory) => DonationHistory) => {
    const history = update(get(historyAtom))
    set(historyAtom, history)
    safeStorage.setItem(STORAGE_KEY, JSON.stringify(history))
  },
)

export type DonationDialogState = {
  source: DonationSource
  scene?: InviteScene
  /** Known for an invitation. Read from the records otherwise. */
  stats?: PracticeStats
  /** Chosen before the dialog opened. */
  amount?: Amount
}

export const donationDialogAtom = atom<DonationDialogState | null>(null)
