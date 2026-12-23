import { DonationDialog, donationDialogAtom } from '@/components/Donation'
import { OUTLINE_BUTTON } from '@/components/ui/styles'
import { useSetAtom } from 'jotai'
import type { PropsWithChildren } from 'react'
import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import IconDonationHouse from '~icons/my-icons/donation-house'

function useOpenDonation() {
  const setDialog = useSetAtom(donationDialogAtom)
  return () => setDialog({ source: 'about' })
}

export function SupportButton() {
  return (
    <button type="button" className={`mx-auto mt-4 !h-11 gap-2 !rounded-lg !px-5 !text-base ${OUTLINE_BUTTON}`} onClick={useOpenDonation()}>
      <IconDonationHouse className="h-5 w-5 text-amber-600 dark:text-amber-400" aria-hidden />
      支持我们
    </button>
  )
}

export function SupportLink({ children }: PropsWithChildren) {
  return (
    <button
      type="button"
      className="rounded text-indigo-600 underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-indigo-300"
      onClick={useOpenDonation()}
    >
      {children}
    </button>
  )
}

/** The invitation. It opens at once for ?support, the link that a phone gives to a computer. */
export function SupportDialog() {
  const openDonation = useOpenDonation()
  const [params, setParams] = useSearchParams()
  const isAsked = params.has('support')
  useEffect(() => {
    if (!isAsked) return
    openDonation()
    // Coming back to the page does not ask again.
    setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAsked])
  return <DonationDialog />
}
