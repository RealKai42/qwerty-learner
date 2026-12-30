import ChangelogLink from './ChangelogLink'
import PayOnPhone from './PayOnPhone'
import Story from './Story'
import Thanks from './Thanks'
import Yuan from './Yuan'
import { AMOUNTS, QR_CODES, isSpecialAmount } from './amounts'
import { townArt } from './art/dialog.js'
import { loadDonationFonts } from './fonts'
import styles from './index.module.css'
import { readPayment } from './payment'
import PhoneDonation from './phone/PhoneDonation'
import type { PracticeStats } from './rules'
import { RULES } from './rules'
import { readPracticeStats } from './stats'
import type { DonationDialogState } from './store'
import { donationDialogAtom, donationHistoryAtom } from './store'
import { toTown } from './town'
import type { Donation, DonationProps } from './useDonation'
import { useDonation } from './useDonation'
import { useIsLow } from '@/components/phone/useIsLow'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent as WindowContent } from '@/components/ui/dialog'
import { ICON_BUTTON } from '@/components/ui/styles'
import { useFreePlace } from '@/hooks/useFreePlace'
import { useIsPhone } from '@/hooks/useIsPhone'
import { useIsTouchDevice } from '@/hooks/useNeedsKeyboard'
import { useAtom, useAtomValue, useStore } from 'jotai'
import { RadioGroup } from 'radix-ui'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import IconAlipay from '~icons/tabler/brand-alipay'
import IconWechat from '~icons/tabler/brand-wechat'
import IconX from '~icons/tabler/x'

const GOODBYE_TIME = 2400

const NO_STATS: PracticeStats = { chapters: 0, words: 0, sentences: 0, practiceDays: 0, streak: 0 }

/** Each time the dialog opens, it starts anew, also when the one before is still fading out. */
let openings = 0

type Content = { id: number; dialog: DonationDialogState; stats: PracticeStats }

export default function DonationDialog() {
  const [dialog, setDialog] = useAtom(donationDialogAtom)
  useReturnFromPaying()
  // Keeps up with other tabs while the dialog is closed.
  useAtomValue(donationHistoryAtom)
  // The content stays while the dialog fades out.
  const [content, setContent] = useState<Content | null>(null)
  const [goodbye, setGoodbye] = useState<PracticeStats | null>(null)

  useEffect(() => {
    if (!dialog) return
    setGoodbye(null)
    // An invitation knows the numbers and has loaded the fonts. It must not wait, or it could appear over the next chapter.
    if (dialog.stats) {
      setContent({ id: ++openings, dialog, stats: dialog.stats })
      return
    }
    let isGone = false
    Promise.all([readPracticeStats().catch(() => NO_STATS), loadDonationFonts()]).then(([stats]) => {
      if (!isGone) setContent({ id: ++openings, dialog, stats })
    })
    return () => {
      isGone = true
    }
  }, [dialog])
  // The practice page is gone after going back in the browser. The next page must not open with the dialog.
  useEffect(() => () => setDialog(null), [setDialog])

  useEffect(() => {
    if (!goodbye) return
    const timer = window.setTimeout(() => setGoodbye(null), GOODBYE_TIME)
    return () => window.clearTimeout(timer)
  }, [goodbye])

  return (
    <>
      {content && (
        <DialogContent
          key={content.id}
          {...content.dialog}
          stats={content.stats}
          isOpen={dialog === content.dialog}
          close={() => setDialog(null)}
          onLeaveWithoutSupport={() => setGoodbye(content.stats)}
          onLeft={() => setContent((now) => (now === content ? null : now))}
        />
      )}
      {goodbye && <Goodbye stats={goodbye} />}
    </>
  )
}

/** A phone can load the page again while someone pays. Before the practice goes on, the question of the dialog comes back. */
function useReturnFromPaying() {
  const store = useStore()
  const isPhone = useIsPhone()
  useEffect(() => {
    const payment = isPhone && readPayment()
    if (!payment) return
    let isGone = false
    const leave = () => {
      isGone = true
    }
    const events = ['pointerdown', 'keydown'] as const
    events.forEach((type) => window.addEventListener(type, leave, true))
    readPracticeStats()
      .catch(() => NO_STATS)
      .then((stats) => {
        if (isGone || store.get(donationDialogAtom)) return
        const { source, scene, amount } = payment
        loadDonationFonts()
        store.set(donationDialogAtom, { source, scene, amount, stats, payment })
      })
    return () => {
      leave()
      events.forEach((type) => window.removeEventListener(type, leave, true))
    }
    // Only for the page that was loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}

/** The dialog stays in its place when the window gets narrower, or a phone is unfolded. */
function DialogContent(props: DonationProps) {
  const donation = useDonation(props)
  return useIsPhone() ? <PhoneDonation {...props} donation={donation} /> : <ComputerDonation {...props} donation={donation} />
}

type ComputerDonationProps = DonationProps & { donation: Donation }

function ComputerDonation({ source, scene, amount: chosenAmount, stats, isOpen, onLeft, donation }: ComputerDonationProps) {
  const { t } = useTranslation()
  const isTouchDevice = useIsTouchDevice()
  const { amount, amountText, title, hasName, reason, supportedDays, town, record, onClose } = donation
  // The introduction has given the reasons. On a tablet, repeating them would push the button to pay out of view.
  const isShort = isTouchDevice && source === 'about'
  const [showsAmounts, setShowsAmounts] = useState(!isShort || chosenAmount === undefined)
  const amountsRef = useRef<HTMLDivElement>(null)

  const labelId = useId()
  const onChooseAmount = (value: string) => donation.onChooseAmount(AMOUNTS.find((option) => `${option}` === value) ?? amount)

  const onChangeAmount = () => {
    // The amounts take the place of the button, and its focus.
    flushSync(() => setShowsAmounts(true))
    amountsRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
  }

  const codes = (
    <div className="flex justify-between gap-6">
      <QrCode image={QR_CODES[amount][0]} name={t('donate.alipay')} icon={<IconAlipay className="h-4 w-4 text-[#1677ff]" />} />
      <QrCode image={QR_CODES[amount][1]} name={t('donate.weChat')} icon={<IconWechat className="h-4 w-4 text-[#07c160]" />} />
    </div>
  )

  return (
    <Dialog open={isOpen} onOpenChange={(isOpen) => !isOpen && onClose()}>
      {/* No button has the focus at first, because Enter and Space can be meant for the results that an invitation covers. */}
      <WindowContent
        className="w-[460px] max-w-none rounded-[22px] p-0 min-[850px]:w-[800px]"
        initialFocus="window"
        closeLabel={null}
        onLeft={onLeft}
      >
        {donation.isThanks ? (
          <Thanks stats={stats} reason={reason} onSave={() => record('save-card')} onClose={onClose} />
        ) : (
          <>
            {/* It stays in view when a low window scrolls the dialog. */}
            <div className="sticky top-3 z-10 flex h-0 justify-end pr-3">
              <button type="button" className={`mt-3 bg-card ${ICON_BUTTON}`} onClick={onClose} aria-label={t('common.close')}>
                <IconX className="h-5 w-5" />
              </button>
            </div>
            <div className="grid min-h-[520px] overflow-clip rounded-[22px] min-[850px]:grid-cols-[360px_1fr]">
              <Story
                title={title}
                hasName={hasName}
                reason={isShort ? undefined : reason}
                supportedDays={supportedDays}
                stats={stats}
                town={town}
                isSpecial={isSpecialAmount(amount)}
                isShort={isShort}
              />
              <div className="flex min-w-0 flex-col px-5 pt-4 min-[480px]:px-8 min-[850px]:px-9 min-[850px]:pt-9">
                {showsAmounts && (
                  <RadioGroup.Root ref={amountsRef} value={`${amount}`} onValueChange={onChooseAmount} aria-labelledby={labelId}>
                    <p id={labelId} className="sr-only min-[850px]:not-sr-only min-[850px]:text-[17px] min-[850px]:font-semibold">
                      {t('donate.chooseAmount')}
                    </p>
                    <div className="grid grid-cols-6 gap-2 max-[480px]:gap-1.5 min-[850px]:mt-3.5 min-[850px]:grid-cols-3">
                      {AMOUNTS.map((option) => (
                        <RadioGroup.Item
                          key={option}
                          value={`${option}`}
                          className="flex h-11 items-center justify-center rounded-xl bg-secondary text-base font-semibold whitespace-nowrap text-secondary-foreground transition-colors duration-150 hover:bg-border focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card data-[state=checked]:bg-[#FFC94D] data-[state=checked]:text-[#3a2a00] max-[340px]:text-[13px]"
                        >
                          {option === 'custom' ? t('donate.custom') : <Yuan amount={option} />}
                        </RadioGroup.Item>
                      ))}
                    </div>
                  </RadioGroup.Root>
                )}
                {showsAmounts ? (
                  <p className="mt-2.5 text-[15px] leading-6 text-secondary-foreground">{amountText}</p>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[15px] leading-6 text-secondary-foreground">{amountText}</p>
                    <Button type="button" variant="ghost" className="-mr-3.5 h-11 shrink-0" onClick={onChangeAmount}>
                      {t('donate.changeAmount')}
                    </Button>
                  </div>
                )}

                {isTouchDevice ? <PayOnPhone amount={amount} codes={codes} onAction={record} /> : <div className="mt-5">{codes}</div>}
                <p className="mt-3 text-[13px] leading-5 text-muted-foreground">{t('donate.hint')}</p>
                <ChangelogLink className="mt-1.5" />

                {/* It stays in view too, except on a phone on its side, where it would cover the button to pay. */}
                <div
                  className={`sticky bottom-0 mt-auto flex items-center bg-card pt-4 pb-5 ${
                    isTouchDevice ? '[@media(max-height:480px)]:static' : ''
                  }`}
                >
                  <Button type="button" variant="ghost" className="-ml-3.5 h-10" onClick={onClose}>
                    {t(scene ? 'donate.later' : 'common.close')}
                  </Button>
                  {donation.hasPicture && (
                    <Button type="button" variant="ghost" className="h-10" onClick={donation.openPicture}>
                      {t('donate.openCard')}
                    </Button>
                  )}
                  {donation.offersMute && (
                    <Button type="button" variant="ghost" className="h-10" onClick={donation.onMute}>
                      {t('donate.mute', { days: RULES.muteDays })}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    className="ml-auto h-10 rounded-[10px] px-5 text-[15px] dark:bg-gray-700 dark:hover:bg-gray-600"
                    onClick={donation.onConfirm}
                  >
                    {t('donate.confirm')}
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </WindowContent>
    </Dialog>
  )
}

/** A short word for people who leave without a donation. It does not take the focus or the keys. */
function Goodbye({ stats }: { stats: PracticeStats }) {
  const { t } = useTranslation()
  const art = useMemo(() => townArt(toTown(stats), { night: true, beacon: true }), [stats])
  const isPhone = useIsPhone()
  const isLow = useIsLow()
  const ref = useRef<HTMLDivElement>(null)
  const top = useFreePlace(ref, isPhone ? (isLow ? 96 : 176) : 24, true)
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-4" style={{ top }}>
      <div
        ref={ref}
        data-toast
        role="status"
        className={`${styles.goodbye} flex items-center gap-3 rounded-2xl bg-card py-2.5 pr-[22px] pl-3.5 text-[15px] text-foreground shadow-[0_10px_34px_rgb(16_12_50/0.24)]`}
      >
        <div
          aria-hidden
          className="h-[60px] w-[76px] overflow-hidden rounded-[10px] [&>svg]:h-full [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: art }}
        />
        {t('donate.goodbye')}
      </div>
    </div>
  )
}

function QrCode({ image, name, icon }: { image: string; name: string; icon: JSX.Element }) {
  const { t } = useTranslation()
  return (
    <figure className="max-w-[168px] min-w-0 flex-1">
      {/* The codes need a white edge to scan, also in the dark. */}
      <img src={image} alt={name} className="aspect-square w-full bg-white dark:rounded-xl dark:p-2.5" />
      <figcaption className="mt-2 flex items-center justify-center gap-1.5 text-sm leading-[18px] text-secondary-foreground">
        {icon}
        {t('donate.scanWith', { name })}
      </figcaption>
    </figure>
  )
}
