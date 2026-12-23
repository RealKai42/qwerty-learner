import type { Amount } from './amounts'
import { ALIPAY_LINKS } from './amounts'
import { CopyLinkButton, SITE_URL } from '@/components/CopyLink'
import { PRIMARY_BUTTON } from '@/components/ui/styles'
import { useTranslation } from 'react-i18next'
import IconAlipay from '~icons/tabler/brand-alipay'

type PayOnPhoneProps = {
  amount: Amount
  onAction: (action: 'open-alipay' | 'copy-link') => void
}

/**
 * How to pay on the device that shows the codes, which cannot scan its own screen.
 * The codes for Alipay are links. WeChat Pay does not take the codes of shops from the album, and may treat others the same.
 */
export default function PayOnPhone({ amount, onAction }: PayOnPhoneProps) {
  const { t } = useTranslation()
  return (
    <div className="mt-3 text-[13px] leading-5 text-gray-600 dark:text-gray-300">
      <a
        className={`!h-11 gap-2 !rounded-[10px] !text-base ${PRIMARY_BUTTON}`}
        href={ALIPAY_LINKS[amount]}
        target="_blank"
        rel="noreferrer"
        onClick={() => onAction('open-alipay')}
      >
        <IconAlipay className="h-5 w-5 shrink-0" aria-hidden />
        {t(amount === 'custom' ? 'donate.phone.openAlipay' : 'donate.phone.payWithAlipay', { amount })}
      </a>
      <div className="mt-3 flex items-center justify-between gap-3 max-[380px]:flex-col max-[380px]:items-start max-[380px]:gap-2">
        <p>{t('donate.phone.weChat')}</p>
        <CopyLinkButton compact url={`${SITE_URL}about?support`} onCopy={() => onAction('copy-link')} />
      </div>
      <p className="mt-3">{t('donate.phone.scan')}</p>
    </div>
  )
}
