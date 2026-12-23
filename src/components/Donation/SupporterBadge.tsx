import { isGoldAmount } from './amounts'
import { donationDialogAtom, donationHistoryAtom } from './store'
import gold from '@/assets/keycap-gold.svg'
import mint from '@/assets/keycap-mint.svg'
import Tooltip from '@/components/Tooltip'
import { ICON_BUTTON } from '@/components/ui/styles'
import { useAtomValue, useSetAtom } from 'jotai'
import { useTranslation } from 'react-i18next'

/** The keycap of a supporter, beside the logo. It opens the card again. */
export default function SupporterBadge() {
  const { t } = useTranslation()
  const { supports } = useAtomValue(donationHistoryAtom)
  const setDialog = useSetAtom(donationDialogAtom)
  if (supports.length === 0) return null

  return (
    <Tooltip content={t('donate.badge')} placement="bottom">
      <button
        type="button"
        className={`-ml-1.5 ${ICON_BUTTON}`}
        aria-label={t('donate.badge')}
        onClick={(e) => {
          setDialog({ source: 'badge' })
          e.currentTarget.blur()
        }}
      >
        <img src={supports.some(({ amount }) => isGoldAmount(amount)) ? gold : mint} alt="" className="h-[22px] w-[22px]" />
      </button>
    </Tooltip>
  )
}
