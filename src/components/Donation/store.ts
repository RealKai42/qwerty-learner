import type { Amount } from './amounts'
import type { DonationHistory, InviteScene, PracticeStats } from './rules'
import { EMPTY_HISTORY } from './rules'
import { DONATE_DATE } from '@/constants'
import type { DonationSource } from '@/utils'
import dayjs from 'dayjs'
import { atom } from 'jotai'

const STORAGE_KEY = 'donation'

export function readHistory(): DonationHistory {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) return { ...EMPTY_HISTORY, ...JSON.parse(saved) }
    // People who donated before this version are supporters too.
    const donateDate = localStorage.getItem(DONATE_DATE)
    if (donateDate && dayjs(donateDate).isValid()) return { ...EMPTY_HISTORY, supports: [{ at: dayjs(donateDate).valueOf() }] }
  } catch {
    // The browser blocks the storage, or the value is broken.
  }
  return EMPTY_HISTORY
}

const historyAtom = atom<DonationHistory>(readHistory())

export const donationHistoryAtom = atom(
  (get) => get(historyAtom),
  (get, set, update: (old: DonationHistory) => DonationHistory) => {
    const history = update(get(historyAtom))
    set(historyAtom, history)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history))
    } catch {
      // Without storage the history lasts until the page is closed.
    }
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
