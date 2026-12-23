import type { Amount } from './amounts'
import { ALIPAY_LINKS } from './amounts'
import { CopyLinkButton, SITE_URL } from '@/components/CopyLink'
import { PRIMARY_BUTTON } from '@/components/ui/styles'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconAlipay from '~icons/tabler/brand-alipay'

const SUPPORT_URL = `${SITE_URL}about?support`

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
  const [showsUrl, setShowsUrl] = useState(false)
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
      <p className="mt-1.5">{t('donate.phone.otherBrowser')}</p>
      <div className="mt-3 flex items-center justify-between gap-3 max-[380px]:flex-col max-[380px]:items-start max-[380px]:gap-2">
        <p>{t('donate.phone.weChat')}</p>
        <CopyLinkButton
          compact
          url={SUPPORT_URL}
          onCopy={(isCopied) => {
            setShowsUrl(!isCopied)
            onAction('copy-link')
          }}
        />
      </div>
      {showsUrl && <p className="mt-2 select-all break-all">{SUPPORT_URL}</p>}
      <p className="mt-3">{t('donate.phone.scan')}</p>
    </div>
  )
}
