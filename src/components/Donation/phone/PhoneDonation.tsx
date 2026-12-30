import ChangelogLink from '../ChangelogLink'
import { ReasonWords, StoryTitle } from '../Story'
import Thanks from '../Thanks'
import Yuan from '../Yuan'
import { ALIPAY_LINKS, AMOUNTS } from '../amounts'
import styles from '../index.module.css'
import type { Payment } from '../payment'
import { readPayment, savePayment } from '../payment'
import { RULES } from '../rules'
import type { Donation, DonationProps } from '../useDonation'
import PhoneStory from './PhoneStory'
import WeChatStep from './WeChatStep'
import { FOOTER, LOW_FOOTER } from './styles'
import { copyText } from '@/components/CopyLink'
import { SheetHeader } from '@/components/phone/Sheet'
import SheetFrame from '@/components/phone/SheetFrame'
import { PHONE_BUTTON, PHONE_PRIMARY_BUTTON } from '@/components/phone/styles'
import { useIsShort } from '@/components/phone/useIsLow'
import { FOCUS_RING } from '@/components/ui/styles'
import { isInWeChat } from '@/utils/savePicture'
import { RadioGroup } from 'radix-ui'
import type { MouseEvent, ReactNode } from 'react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconAlipay from '~icons/tabler/brand-alipay'
import IconWechat from '~icons/tabler/brand-wechat'
import IconX from '~icons/tabler/x'

type Step = 'amount' | 'weChat' | 'alipay' | 'ask'

/** A tap that was meant for what was there before is no choice, in milliseconds. */
const GRACE_TIME = { open: 700, step: 350 }
/** With Alipay beside this page, the page is never out of sight, so the question comes by itself, in milliseconds. */
const ASK_DELAY = 1500

const TEXT_BUTTON = `flex h-11 items-center justify-center whitespace-nowrap rounded-lg px-3 text-[15px] text-secondary-foreground active:bg-accent ${FOCUS_RING}`

type PhoneDonationProps = DonationProps & { donation: Donation }

/** The invitation on a phone, which cannot scan its own screen: the amount, the way to pay, and the question once someone comes back. */
export default function PhoneDonation(props: PhoneDonationProps) {
  const { source, scene, amount: chosenAmount, payment: returning, stats, isOpen, onLeft, donation } = props
  const { t } = useTranslation()
  const { amount, isThanks, record, onClose } = donation
  const isShortScreen = useIsShort()
  const [step, setStep] = useState<Step>(returning ? 'ask' : 'amount')
  const [way, setWay] = useState<Payment['way']>(returning?.way ?? 'alipay')
  const panelRef = useRef<HTMLDivElement>(null)
  const graceRef = useRef({ from: performance.now(), time: GRACE_TIME.open })
  useEffect(() => {
    // A slow phone takes a moment to draw the town, and nobody can choose before that.
    const frame = requestAnimationFrame(() => (graceRef.current.from = performance.now()))
    return () => cancelAnimationFrame(frame)
  }, [])
  useLayoutEffect(() => {
    // The second of two taps would close the picture before anyone has seen it.
    if (isThanks) graceRef.current = { from: performance.now(), time: GRACE_TIME.open }
  }, [isThanks])
  const isOpeningAlipayRef = useRef(false)
  const hasCodeRef = useRef(false)
  const isEarly = () => performance.now() - graceRef.current.from < graceRef.current.time

  const show = (next: Step) => {
    isOpeningAlipayRef.current = false
    hasCodeRef.current = false
    graceRef.current = { from: performance.now(), time: next === 'ask' ? GRACE_TIME.open : GRACE_TIME.step }
    setStep(next)
    // The button that had the focus is gone.
    panelRef.current?.focus({ preventScroll: true })
  }

  const startPayment = (by: Payment['way']) => {
    setWay(by)
    savePayment({ way: by, amount, source, scene, reason: donation.reason })
  }

  const askTimerRef = useRef(0)
  const openAlipay = () => {
    isOpeningAlipayRef.current = true
    record('open-alipay')
    startPayment('alipay')
    window.clearTimeout(askTimerRef.current)
    askTimerRef.current = window.setTimeout(() => show('ask'), ASK_DELAY)
  }

  const isAsking = isOpen && !isThanks
  const onReturnRef = useRef(() => undefined as void)
  onReturnRef.current = () => {
    const payment = isAsking && readPayment()
    if (!payment) return
    record('return', payment.amount)
    donation.returnTo(payment.amount)
    setWay(payment.way)
    window.clearTimeout(askTimerRef.current)
    show('ask')
  }
  const onLeaveRef = useRef(() => undefined as void)
  onLeaveRef.current = () => {
    // The code can be saved with a long press alone, which no page notices. Without a code, there is nothing to pay.
    if (isAsking && step === 'weChat' && hasCodeRef.current && !isOpeningAlipayRef.current) startPayment('weChat')
  }
  useEffect(() => {
    let wasHidden = false
    const onChange = () => {
      if (document.hidden) onLeaveRef.current()
      else if (wasHidden) onReturnRef.current()
      wasHidden = document.hidden
    }
    document.addEventListener('visibilitychange', onChange)
    return () => {
      document.removeEventListener('visibilitychange', onChange)
      window.clearTimeout(askTimerRef.current)
    }
  }, [])
  useEffect(() => {
    if (!isAsking) window.clearTimeout(askTimerRef.current)
  }, [isAsking])

  const onBack = () => {
    if (isThanks || step === 'amount') return onClose()
    window.clearTimeout(askTimerRef.current)
    // The question comes back with the next return, because only an answer or closing the dialog settles it.
    show('amount')
  }
  const onTapOutside = () => {
    if (!isEarly()) onClose()
  }
  const ignoreEarlyTap = (event: MouseEvent) => {
    if (!isEarly()) return
    event.preventDefault()
    event.stopPropagation()
  }

  const labelId = useId()
  const onChooseAmount = (value: string) => donation.onChooseAmount(AMOUNTS.find((option) => `${option}` === value) ?? amount)
  const amountValues = { amount }
  const isCustom = amount === 'custom'
  /** The same tap leads to another page here than in the browser of the phone. */
  const alipayButton = (className: string, children: ReactNode) =>
    isInWeChat ? (
      <button type="button" className={className} onClick={() => show('alipay')}>
        {children}
      </button>
    ) : (
      <a className={className} href={ALIPAY_LINKS[amount]} target="_blank" rel="noreferrer" onClick={openAlipay}>
        {children}
      </a>
    )
  const openWeChat = () => {
    record('open-wechat')
    show('weChat')
  }
  const laterButton = (
    <button type="button" className={`w-full ${TEXT_BUTTON}`} onClick={onClose}>
      {t('donate.later')}
    </button>
  )

  let content: ReactNode
  if (isThanks) {
    content = (
      <div className="min-h-0 overflow-y-auto overscroll-contain bg-[#1B1D4F]">
        <Thanks stats={stats} reason={donation.reason} onSave={() => record('save-card')} onClose={onClose} />
      </div>
    )
  } else if (step === 'amount') {
    // The introduction has given the reasons, above its amounts.
    const isShort = source === 'about' && chosenAmount !== undefined
    content = (
      <>
        <PhoneStory donation={donation} stats={stats} isShort={isShort} />
        <button
          type="button"
          aria-label={t('common.close')}
          onClick={onClose}
          className="absolute top-1.5 right-1.5 z-10 flex h-11 w-11 items-center justify-center focus:outline-hidden"
        >
          <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-black/50 text-white low:bg-accent low:text-secondary-foreground">
            <IconX className="h-[18px] w-[18px]" />
          </span>
        </button>
        <div className="min-h-0 flex-auto overflow-y-auto overscroll-contain px-gutter pt-5 low:pt-3">
          <StoryTitle
            title={donation.title}
            className={`text-[22px] low:pr-10 ${donation.hasName ? 'line-clamp-3' : `min-[360px]:text-2xl ${styles.title}`}`}
          />
          {!isShort && (
            <p className="mt-1.5 text-[15px] leading-6 text-pretty whitespace-pre-line text-secondary-foreground max-[359px]:text-[14px] max-[359px]:leading-[21px]">
              <ReasonWords reason={donation.reason} supportedDays={donation.supportedDays} />
            </p>
          )}
          <RadioGroup.Root value={`${amount}`} onValueChange={onChooseAmount} aria-labelledby={labelId} className="mt-4 low:mt-3">
            <p id={labelId} className="sr-only">
              {t('donate.chooseAmount')}
            </p>
            <div className="grid grid-cols-3 gap-2 low:grid-cols-6">
              {AMOUNTS.map((option) => (
                <RadioGroup.Item
                  key={option}
                  value={`${option}`}
                  className="flex h-12 items-center justify-center rounded-xl bg-gray-100 text-[17px] font-semibold whitespace-nowrap text-gray-700 transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary data-[state=checked]:bg-[#FFC94D] data-[state=checked]:text-[#3a2a00] dark:data-[state=unchecked]:bg-gray-800 dark:data-[state=unchecked]:text-gray-200 [@media(max-height:600px)]:h-11"
                >
                  {option === 'custom' ? t('donate.custom') : <Yuan amount={option} />}
                </RadioGroup.Item>
              ))}
            </div>
          </RadioGroup.Root>
          <p className="pt-2.5 pb-1 text-[15px] leading-6 text-secondary-foreground">{donation.amountText}</p>
          {/* A short screen has room for the ways to pay only. */}
          {!isShortScreen && <ChangelogLink className="-my-1.5 flex h-11 w-fit items-center" />}
        </div>
        <div className={`${FOOTER} ${LOW_FOOTER}`}>
          <div className="flex min-w-0 flex-1 gap-2.5">
            <button type="button" className={`gap-2 ${PHONE_PRIMARY_BUTTON}`} onClick={openWeChat}>
              <IconWechat className="h-6 w-6 shrink-0" aria-hidden />
              {t('donate.weChat')}
            </button>
            {alipayButton(
              `gap-2 ${PHONE_PRIMARY_BUTTON}`,
              <>
                <IconAlipay className="h-6 w-6 shrink-0" aria-hidden />
                {t('donate.alipay')}
              </>,
            )}
          </div>
          <div className="mt-1 low:mt-0 low:flex">
            <button type="button" className={`w-full ${TEXT_BUTTON}`} onClick={onClose}>
              {t(scene ? 'donate.later' : 'common.close')}
            </button>
            {donation.hasPicture && (
              <button type="button" className={`w-full ${TEXT_BUTTON}`} onClick={donation.openPicture}>
                {t('donate.openCard')}
              </button>
            )}
            {donation.offersMute && (
              <button type="button" className={`w-full ${TEXT_BUTTON}`} onClick={donation.onMute}>
                {t('donate.mute', { days: RULES.muteDays })}
              </button>
            )}
          </div>
        </div>
      </>
    )
  } else if (step === 'weChat') {
    content = (
      <WeChatStep
        amount={amount}
        onClose={onClose}
        onDrawn={() => (hasCodeRef.current = true)}
        onSaved={() => {
          record('save-code')
          startPayment('weChat')
        }}
        others={
          <>
            {alipayButton(TEXT_BUTTON, t('donate.phone.useAlipay'))}
            {/* Someone can have scanned the code with another phone. */}
            <button type="button" className={TEXT_BUTTON} onClick={donation.onConfirm}>
              {t('donate.phone.paid')}
            </button>
          </>
        }
      />
    )
  } else if (step === 'alipay') {
    content = (
      <CopyStep
        title={t(isCustom ? 'donate.phone.alipayTitleCustom' : 'donate.phone.alipayTitle', amountValues)}
        text={t(isCustom ? 'donate.phone.copyDetailCustom' : 'donate.phone.copyDetail', amountValues)}
        url={ALIPAY_LINKS[amount]}
        onClose={onClose}
        onCopied={() => {
          record('copy-link')
          startPayment('link')
        }}
        onPaid={donation.onConfirm}
      >
        <button type="button" className={`mt-2.5 gap-2 ${PHONE_BUTTON}`} onClick={openWeChat}>
          <IconWechat className="h-6 w-6 shrink-0 text-[#07c160]" aria-hidden />
          {t('donate.phone.useWeChat')}
        </button>
        {laterButton}
      </CopyStep>
    )
  } else {
    const notYet = t('donate.phone.notYet')
    content = (
      <>
        <SheetHeader title={t('donate.phone.askTitle')} onClose={onClose} />
        <p className="px-gutter text-[15px] leading-6 text-secondary-foreground">{t('donate.phone.askDetail')}</p>
        <div className={`${FOOTER} pt-5!`}>
          <button type="button" className={PHONE_PRIMARY_BUTTON} onClick={donation.onConfirm}>
            {t('donate.phone.paid')}
          </button>
          {way === 'alipay' ? (
            alipayButton(`mt-2.5 ${PHONE_BUTTON}`, notYet)
          ) : (
            <button
              type="button"
              className={`mt-2.5 ${PHONE_BUTTON}`}
              onClick={() => {
                // The code or the link is still there, so the way back leads to the question again.
                startPayment(way)
                show(way === 'weChat' ? 'weChat' : 'alipay')
              }}
            >
              {notYet}
            </button>
          )}
          <div className="mt-1">{laterButton}</div>
        </div>
      </>
    )
  }

  return (
    <SheetFrame
      isOpen={isOpen}
      onClose={onTapOutside}
      onPullDown={onClose}
      onBack={onBack}
      onLeft={onLeft}
      onClickCapture={ignoreEarlyTap}
      panelRef={panelRef}
      heightClassName="max-h-[calc(100dvh-0.75rem)]"
    >
      {content}
    </SheetFrame>
  )
}

type CopyStepProps = {
  title: string
  text: string
  url: string
  onClose: () => void
  onCopied: () => void
  onPaid: () => void
  children: ReactNode
}

/** WeChat does not open Alipay, but the link works in the browser of the phone. */
function CopyStep({ title, text, url, onClose, onCopied, onPaid, children }: CopyStepProps) {
  const { t } = useTranslation()
  const [result, setResult] = useState<'copied' | 'failed'>()
  return (
    <>
      <SheetHeader title={title} onClose={onClose} />
      <div className="min-h-0 overflow-y-auto overscroll-contain px-gutter text-[15px] leading-6 text-secondary-foreground">
        <p>{text}</p>
        {result === 'failed' && (
          <p role="status" className="mt-2">
            {t('donate.phone.copyFailed')}
            <span className="mt-1 block break-all text-foreground select-all">{url}</span>
          </p>
        )}
      </div>
      <div className={`${FOOTER} pt-5!`}>
        <button
          type="button"
          className={PHONE_PRIMARY_BUTTON}
          onClick={async () => {
            const isCopied = await copyText(url)
            setResult(isCopied ? 'copied' : 'failed')
            // The address is on show then, and can be copied by hand.
            onCopied()
          }}
        >
          <span aria-live="polite">{t(result === 'copied' ? 'donate.phone.copied' : 'donate.phone.copy')}</span>
        </button>
        {children}
        {result && (
          <button type="button" className={`w-full ${TEXT_BUTTON}`} onClick={onPaid}>
            {t('donate.phone.paid')}
          </button>
        )}
      </div>
    </>
  )
}
