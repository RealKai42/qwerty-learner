import type { Amount } from './amounts'
import { ALIPAY_LINKS } from './amounts'
import { CopyLinkButton, SITE_URL } from '@/components/CopyLink'
import { OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconAlipay from '~icons/tabler/brand-alipay'
import IconWechat from '~icons/tabler/brand-wechat'
import IconChevronDown from '~icons/tabler/chevron-down'

const SUPPORT_URL = `${SITE_URL}about?support`

/** Its browser may refuse to open Alipay. */
const isInWeChat = /MicroMessenger/i.test(navigator.userAgent)

type PayOnPhoneProps = {
  amount: Amount
  codes: JSX.Element
  onAction: (action: 'open-alipay' | 'copy-link') => void
}

/**
 * How to pay on the device that shows the codes, which cannot scan its own screen.
 * The codes for Alipay are links. WeChat Pay does not take the codes of shops from the album, and may treat others the same.
 */
export default function PayOnPhone({ amount, codes, onAction }: PayOnPhoneProps) {
  const { t } = useTranslation()
  const [showsUrl, setShowsUrl] = useState(false)
  const [hasOpened, setHasOpened] = useState(isInWeChat)
  const [showsWeChat, setShowsWeChat] = useState(isInWeChat)
  const copyRef = useRef<HTMLDivElement>(null)
  const hasAskedRef = useRef(false)
  // On a small phone, the way to pay would open below the edge.
  useEffect(() => {
    if (showsWeChat && hasAskedRef.current) copyRef.current?.scrollIntoView({ block: 'nearest' })
  }, [showsWeChat])

  return (
    <div className="mt-4 text-sm leading-6 text-gray-600 dark:text-gray-300">
      <a
        className={`!h-12 gap-2 !rounded-xl !text-base ${PRIMARY_BUTTON}`}
        href={ALIPAY_LINKS[amount]}
        target="_blank"
        rel="noreferrer"
        onClick={() => {
          onAction('open-alipay')
          setHasOpened(true)
        }}
      >
        <IconAlipay className="h-5 w-5 shrink-0" aria-hidden />
        {t(amount === 'custom' ? 'donate.phone.openAlipay' : 'donate.phone.payWithAlipay', { amount })}
      </a>
      {hasOpened && <p className="mt-1.5 text-[13px] leading-5">{t('donate.phone.otherBrowser')}</p>}
      <button
        type="button"
        className={`mt-2.5 !h-12 w-full gap-2 !rounded-xl !text-base min-[640px]:hidden ${OUTLINE_BUTTON}`}
        aria-expanded={showsWeChat}
        onClick={() => {
          hasAskedRef.current = true
          setShowsWeChat(!showsWeChat)
        }}
      >
        <IconWechat className="h-5 w-5 shrink-0 text-[#07c160]" aria-hidden />
        {t('donate.phone.payWithWeChat')}
        <IconChevronDown className={`h-4 w-4 shrink-0 text-gray-500 ${showsWeChat ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {/* A tablet has the room for the codes, and often a phone beside it. */}
      <div className={`mt-4 ${showsWeChat ? '' : 'hidden min-[640px]:block'}`}>
        <div className="mb-4 min-[640px]:hidden">
          <p>{t('donate.phone.weChat')}</p>
          <div ref={copyRef} className="mt-2 flex scroll-mb-24">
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
          <p className="mt-4">{t('donate.phone.scan')}</p>
        </div>
        {codes}
      </div>
    </div>
  )
}
