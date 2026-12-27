import { AMOUNTS, DonationDialog, donationDialogAtom } from '@/components/Donation'
import type { Amount } from '@/components/Donation'
import { townPage } from '@/components/Donation/art/dialog.js'
import { TEXT_LINK } from '@/components/ui/styles'
import { useIsPhoneWidth } from '@/hooks/useIsPhoneWidth'
import { isOpenDarkModeAtom } from '@/store'
import { useAtomValue, useSetAtom } from 'jotai'
import type { PropsWithChildren } from 'react'
import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

function useOpenDonation() {
  const setDialog = useSetAtom(donationDialogAtom)
  return (amount?: Amount) => setDialog({ source: 'about', amount })
}

const AMOUNT_BUTTON =
  'h-14 whitespace-nowrap rounded-[14px] text-xl font-bold transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-800 md:h-16 md:text-[23px]'

/** Each amount opens the invitation with its codes. None stands out, so that a small one is as welcome as a large one. */
export function SupportAmounts() {
  const openDonation = useOpenDonation()
  return (
    <div role="group" aria-label="选择金额" className="grid grid-cols-3 gap-2.5">
      {AMOUNTS.map((amount) =>
        amount === 'custom' ? (
          <button
            key={amount}
            type="button"
            className={`border border-gray-200 bg-white hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-700 dark:hover:bg-gray-600 ${AMOUNT_BUTTON} text-[17px]!`}
            onClick={() => openDonation(amount)}
          >
            随意
          </button>
        ) : (
          <button
            key={amount}
            type="button"
            className={`bg-[#FFC94D] text-[#3a2a00] hover:bg-[#FFBE2E] ${AMOUNT_BUTTON}`}
            onClick={() => openDonation(amount)}
          >
            {amount} <span className="text-[0.62em] font-semibold">元</span>
          </button>
        ),
      )}
    </div>
  )
}

const TOWN = { days: 60, words: 4000, theme: 0, seed: 'you' }

/** The town of the invitation, some months into the practice. */
export function SupportPicture({ className }: { className: string }) {
  const isDark = useAtomValue(isOpenDarkModeAtom)
  const art = useMemo(() => townPage(TOWN, isDark), [isDark])
  return <div aria-hidden className={`[&>svg]:h-full [&>svg]:w-full ${className}`} dangerouslySetInnerHTML={{ __html: art }} />
}

export function SupportLink({ children }: PropsWithChildren) {
  const openDonation = useOpenDonation()
  return (
    <button
      type="button"
      className="rounded-sm text-indigo-600 underline underline-offset-4 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-indigo-300"
      onClick={() => openDonation()}
    >
      {children}
    </button>
  )
}

/** For the top of the page on a phone, where the amounts are many screens down. */
export function SupportHeaderButton() {
  const openDonation = useOpenDonation()
  if (!useIsPhoneWidth()) return null
  return (
    <button
      type="button"
      className={`h-11 px-1 text-[15px] font-medium whitespace-nowrap text-gray-700 dark:text-gray-200 ${TEXT_LINK}`}
      onClick={() => openDonation()}
    >
      支持我们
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
