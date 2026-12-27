import { SITE_URL } from '@/components/CopyLink'
import { AMOUNTS, DonationDialog, donationDialogAtom, readPayment } from '@/components/Donation'
import { runWhenClosed } from '@/hooks/useCloseOnBack'
import { isPhone } from '@/hooks/useIsPhone'
import { INTRODUCTION_URL, isIntroductionBehind } from '@/utils/introduction'
import { getAskedAmount, isFromIntroduction } from '@/utils/supportLink'
import { useAtom } from 'jotai'
import { useEffect, useRef } from 'react'

/** Until the dialog has faded out. */
const FADE_TIME = 250

function leave() {
  if (!isFromIntroduction()) window.location.replace(SITE_URL)
  else if (isIntroductionBehind()) window.history.back()
  // The amount was opened in a tab of its own. The amounts are in this part of the introduction.
  else window.location.replace(`${INTRODUCTION_URL}#support`)
}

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

  // A browser can keep the page as it was left, without the invitation, and show it again on the way forward.
  useEffect(() => {
    const onPageShow = ({ persisted }: PageTransitionEvent) => persisted && !dialog && window.location.reload()
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [dialog])

  useEffect(() => {
    if (dialog) wasOpenRef.current = true
    if (dialog || !wasOpenRef.current) return
    const timer = window.setTimeout(() => runWhenClosed(leave), FADE_TIME)
    return () => window.clearTimeout(timer)
  }, [dialog])

  return (
    <main className="min-h-screen w-full bg-background">
      <DonationDialog />
    </main>
  )
}
