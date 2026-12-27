import { SITE_URL } from '@/components/CopyLink'
import { AMOUNTS, DonationDialog, donationDialogAtom, readPayment } from '@/components/Donation'
import { isPhone } from '@/hooks/useIsPhone'
import { INTRODUCTION_URL, isIntroductionBehind } from '@/utils/introduction'
import { getAskedAmount } from '@/utils/supportLink'
import { useAtom } from 'jotai'
import { useEffect, useRef } from 'react'

/** Until the dialog has faded out. */
const FADE_TIME = 250

/** Whether an amount of the introduction led here. An old link, /about?support, also comes from there, but nothing is behind it to go back to. */
const isFromIntroduction = () => document.referrer.startsWith(INTRODUCTION_URL) && !/[?&]support\b/.test(document.referrer)

/** Only the invitation, so that it is there at once. It leads back to the introduction, or to the practice. */
export default function SupportPage() {
  const [dialog, setDialog] = useAtom(donationDialogAtom)
  const wasOpenRef = useRef(false)

  useEffect(() => {
    // Someone comes back from paying. The dialog itself would wait for the records and give way to a touch, but here is nothing else to touch.
    const payment = isPhone() && readPayment()
    if (payment) {
      const { source, scene, amount } = payment
      return setDialog({ source, scene, amount, payment })
    }
    const asked = getAskedAmount()
    setDialog({ source: 'about', amount: AMOUNTS.find((amount) => String(amount) === asked) })
  }, [setDialog])

  useEffect(() => {
    if (dialog) wasOpenRef.current = true
    if (dialog || !wasOpenRef.current) return
    const timer = window.setTimeout(() => {
      if (!isFromIntroduction()) window.location.replace(SITE_URL)
      else if (isIntroductionBehind()) window.history.back()
      // The amount was opened in a tab of its own.
      else window.location.replace(INTRODUCTION_URL)
    }, FADE_TIME)
    return () => window.clearTimeout(timer)
  }, [dialog])

  return (
    <main className="min-h-screen w-full bg-white dark:bg-gray-900">
      <DonationDialog />
    </main>
  )
}
