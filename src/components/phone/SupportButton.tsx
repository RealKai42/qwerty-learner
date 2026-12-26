import { donationDialogAtom } from '@/components/Donation'
import { recordOpenInfoPanelAction } from '@/utils'
import { useSetAtom } from 'jotai'
import { useTranslation } from 'react-i18next'
import IconDonationHouse from '~icons/my-icons/donation-house'

/** The way to support the site, at the end of the results. */
export default function SupportButton() {
  const { t } = useTranslation()
  const setDonationDialog = useSetAtom(donationDialogAtom)
  return (
    <button
      type="button"
      className="my-3 flex h-11 items-center gap-2 text-[15px] text-gray-600 dark:text-gray-300"
      onClick={() => {
        recordOpenInfoPanelAction('donate', 'resultScreen')
        setDonationDialog({ source: 'resultScreen' })
      }}
    >
      <IconDonationHouse className="h-5 w-5 text-amber-500 dark:text-amber-300" />
      {t('footer.links.donate')}
    </button>
  )
}
