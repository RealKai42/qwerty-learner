import type { Amount } from './amounts'
import type { Payment } from './payment'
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
// Another tab can invite, or thank for a donation.
historyAtom.onMount = (setHistory) => {
  const onStorage = ({ key }: StorageEvent) => {
    if (key === STORAGE_KEY || key === null) setHistory(readHistory())
  }
  setHistory(readHistory())
  window.addEventListener('storage', onStorage)
  return () => window.removeEventListener('storage', onStorage)
}

export const donationHistoryAtom = atom(
  (get) => get(historyAtom),
  (_get, set, update: (old: DonationHistory) => DonationHistory) => {
    // The news from another tab may not have arrived yet, and a donation must not get lost.
    const history = update(readHistory())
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
  /** Someone comes back from paying. The dialog opens with the question about it. */
  payment?: Payment
}

export const donationDialogAtom = atom<DonationDialogState | null>(null)

/** Whether the results on show lead to an invitation. Until that is known, other offers below the results wait. */
export const inviteStateAtom = atom<'none' | 'deciding' | 'coming'>('none')
