import { useIsTooLow } from './useIsLow'
import { DonationDialog } from '@/components/Donation'
import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

type PhoneFrameProps = {
  children: ReactNode
  /** Whether there are keys on the page, which need some height. It stays as it is while there is none. */
  hasKeys?: boolean
}

/** The whole screen of a phone, with nothing around the page. */
export default function PhoneFrame({ children, hasKeys = false }: PhoneFrameProps) {
  const { t } = useTranslation()
  const isTooLow = useIsTooLow() && hasKeys

  // The page itself never scrolls, only what is in it. The address bar of the browser stays where it is then.
  useEffect(() => {
    document.documentElement.classList.add('phone-page')
    return () => document.documentElement.classList.remove('phone-page')
  }, [])

  return (
    <main className="fixed inset-0 flex h-dvh flex-col bg-background pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      {children}
      {isTooLow && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-1 bg-background text-center" role="alert">
          <p className="text-lg font-medium text-foreground">{t('phone.turn')}</p>
          <p className="text-[15px] text-muted-foreground">{t('phone.turnDetail')}</p>
        </div>
      )}
      <DonationDialog />
    </main>
  )
}
