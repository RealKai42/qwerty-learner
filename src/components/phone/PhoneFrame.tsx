import { DonationDialog, donationDialogAtom } from '@/components/Donation'
import { useCloseOnBack } from '@/hooks/useCloseOnBack'
import { useAtom } from 'jotai'
import type { ReactNode } from 'react'
import { useEffect, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'

const lowLandscape = window.matchMedia('(orientation: landscape) and (max-height: 480px)')
const subscribe = (onChange: () => void) => {
  lowLandscape.addEventListener?.('change', onChange)
  return () => lowLandscape.removeEventListener?.('change', onChange)
}

type PhoneFrameProps = {
  children: ReactNode
  /** Whether the page needs the height of a phone that is held upright. It stays as it is while the phone is turned. */
  isUpright?: boolean
}

/** The whole screen of a phone, with nothing around the page. */
export default function PhoneFrame({ children, isUpright = false }: PhoneFrameProps) {
  const { t } = useTranslation()
  const [donationDialog, setDonationDialog] = useAtom(donationDialogAtom)
  useCloseOnBack(donationDialog !== null, () => setDonationDialog(null))
  const isTurned = useSyncExternalStore(subscribe, () => lowLandscape.matches) && isUpright

  // The page itself never scrolls, only what is in it. The address bar of the browser stays where it is then.
  useEffect(() => {
    document.documentElement.classList.add('phone-page')
    return () => document.documentElement.classList.remove('phone-page')
  }, [])

  return (
    <main className="fixed inset-0 flex h-[100dvh] flex-col bg-white pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] dark:bg-gray-900">
      {children}
      {isTurned && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-1 bg-white text-center dark:bg-gray-900" role="alert">
          <p className="text-lg font-medium text-gray-900 dark:text-gray-100">{t('phone.turn')}</p>
          <p className="text-[15px] text-gray-500 dark:text-gray-400">{t('phone.turnDetail')}</p>
        </div>
      )}
      <DonationDialog />
    </main>
  )
}
