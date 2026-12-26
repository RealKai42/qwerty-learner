import type { Amount } from './amounts'
import { AMOUNTS } from './amounts'
import type { Reason } from './reasons'
import type { InviteScene } from './rules'
import type { DonationSource } from '@/utils'
import { safeStorage } from '@/utils/safeStorage'

const STORAGE_KEY = 'donationPayment'
/** After this, in milliseconds, nobody is on the way back from paying. */
const MAX_AGE = 30 * 60 * 1000

/**
 * Someone has left the page to pay, or has what it takes. A phone often loads the page again when they come back, so this
 * outlives it. It only leads to the question whether they paid, and never counts as a donation.
 */
export type Payment = {
  /** The link that opens Alipay, the same link copied out of WeChat, or the saved code for WeChat. */
  way: 'alipay' | 'link' | 'weChat'
  amount: Amount
  at: number
  source: DonationSource
  scene?: InviteScene
  reason?: Reason
}

export function savePayment(payment: Omit<Payment, 'at'>) {
  safeStorage.setItem(STORAGE_KEY, JSON.stringify({ ...payment, at: Date.now() }))
}

export function clearPayment() {
  safeStorage.removeItem(STORAGE_KEY)
}

export function readPayment(): Payment | undefined {
  const saved = safeStorage.getItem(STORAGE_KEY)
  if (!saved) return
  try {
    const payment: Payment = JSON.parse(saved)
    const age = Date.now() - payment.at
    if (age >= 0 && age < MAX_AGE && AMOUNTS.includes(payment.amount)) return payment
  } catch {
    // The value is broken.
  }
  clearPayment()
}
