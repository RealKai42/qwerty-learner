import KeepsakeCard from './KeepsakeCard'
import type { Amount } from './amounts'
import { AMOUNTS, DEFAULT_AMOUNT, MILESTONE_AMOUNT, QR_CODES, isSpecialAmount } from './amounts'
import styles from './index.module.css'
import { keepsakeOf, pickKeepsake } from './keepsake'
import type { PracticeStats } from './rules'
import { RULES } from './rules'
import { readPracticeStats } from './stats'
import type { DonationDialogState } from './store'
import { donationDialogAtom, donationHistoryAtom } from './store'
import { GHOST_BUTTON, ICON_BUTTON, OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import { recordDonationAction } from '@/utils'
import type { DonationEvent } from '@/utils'
import { Dialog, RadioGroup, Transition } from '@headlessui/react'
import dayjs from 'dayjs'
import { useAtom } from 'jotai'
import type { KeyboardEvent } from 'react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconAlipay from '~icons/tabler/brand-alipay'
import IconWechat from '~icons/tabler/brand-wechat'
import IconX from '~icons/tabler/x'

/** Enter and Space do nothing for this long after an invitation appears, in milliseconds. */
const KEY_GRACE_TIME = 600

export default function DonationDialog() {
  const [dialog, setDialog] = useAtom(donationDialogAtom)
  // The content stays while the dialog fades out.
  const [content, setContent] = useState<DonationDialogState | null>(null)
  useEffect(() => {
    if (dialog) setContent(dialog)
  }, [dialog])
  // The practice page is gone after going back in the browser. The next page must not open with the dialog.
  useEffect(() => () => setDialog(null), [setDialog])

  if (!content) return null
  return <DialogContent {...content} isOpen={dialog !== null} close={() => setDialog(null)} onLeft={() => setContent(null)} />
}

type DialogContentProps = DonationDialogState & {
  isOpen: boolean
  close: () => void
  /** The dialog has faded out. */
  onLeft: () => void
}

function DialogContent({ source, scene, stats: knownStats, isOpen, close, onLeft }: DialogContentProps) {
  const { t } = useTranslation()
  const [history, setHistory] = useAtom(donationHistoryAtom)
  const [stats, setStats] = useState<PracticeStats | undefined>(knownStats)
  const [isThanks, setIsThanks] = useState(false)
  // The dialog keeps its words when the user becomes a supporter in it.
  const [{ isSupporter, defaultAmount, offersMute }] = useState(() => ({
    isSupporter: history.supports.length > 0,
    defaultAmount: history.supports.at(-1)?.amount ?? (scene?.isMajor ? MILESTONE_AMOUNT : DEFAULT_AMOUNT),
    offersMute: scene !== undefined && history.dismissals >= RULES.offerMuteAfter,
  }))
  const [amount, setAmount] = useState<Amount>(defaultAmount)
  const [isSaving, setIsSaving] = useState(false)

  const cardRef = useRef<HTMLDivElement>(null)
  const laterRef = useRef<HTMLButtonElement>(null)
  const doneRef = useRef<HTMLButtonElement>(null)
  const shownAtRef = useRef(Date.now())
  const isRecordedRef = useRef(false)

  const record = (action: DonationEvent['action'], currentAmount = amount) =>
    recordDonationAction({
      action,
      source,
      scene: scene?.key.startsWith('dictionary') ? 'dictionary' : scene?.key,
      amount: currentAmount,
      isDefaultAmount: currentAmount === defaultAmount,
      isSupporter,
    })

  useEffect(() => {
    // Strict mode runs effects twice.
    if (isRecordedRef.current) return
    isRecordedRef.current = true
    record('show')
    if (!knownStats) readPracticeStats().then(setStats)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onClose = () => {
    if (!isThanks) {
      record('close')
      if (source === 'invite') setHistory((old) => ({ ...old, dismissals: old.dismissals + 1 }))
    }
    close()
  }

  const onMute = () => {
    record('mute')
    setHistory((old) => ({ ...old, mutedUntil: dayjs().add(RULES.muteDays, 'day').valueOf() }))
    close()
  }

  const onConfirm = () => {
    record('confirm')
    setHistory((old) => ({
      ...old,
      supports: [...old.supports, { at: Date.now(), amount, keepsake: pickKeepsake(old.supports) }],
      dismissals: 0,
      mutedUntil: undefined,
    }))
    setIsThanks(true)
  }

  const onSaveCard = async () => {
    if (!cardRef.current) return
    setIsSaving(true)
    try {
      const [{ toPng }, { saveAs }] = await Promise.all([import('html-to-image'), import('file-saver')])
      saveAs(await toPng(cardRef.current, { pixelRatio: 3 }), 'Qwerty-Learner-thanks.png')
      record('save-card')
    } finally {
      setIsSaving(false)
    }
  }

  useEffect(() => {
    if (isThanks) doneRef.current?.focus()
  }, [isThanks])

  const onKeyDownCapture = (e: KeyboardEvent) => {
    // This key was meant for the results, which the invitation has just covered.
    if (scene && (e.key === 'Enter' || e.key === ' ') && Date.now() - shownAtRef.current < KEY_GRACE_TIME) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  const lastSupport = history.supports.at(-1)
  const edition = isSpecialAmount(lastSupport?.amount) ? 'special' : 'standard'

  return (
    <Transition.Root appear show={isOpen} as={Fragment} afterLeave={onLeft}>
      <Dialog as="div" className="relative z-50" onClose={onClose} initialFocus={laterRef} onKeyDownCapture={onKeyDownCapture}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-150"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/25 dark:bg-black/50" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-200"
              enterFrom="opacity-0 translate-y-2 scale-[0.98]"
              enterTo="opacity-100 translate-y-0 scale-100"
              leave="ease-in duration-150"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-[0.98]"
            >
              <Dialog.Panel className="relative w-[29rem] rounded-2xl bg-white px-8 pb-6 pt-8 text-gray-900 shadow-2xl dark:bg-gray-800 dark:text-gray-100">
                <button type="button" className={`absolute right-3 top-3 ${ICON_BUTTON}`} onClick={onClose} aria-label={t('common.close')}>
                  <IconX className="h-5 w-5" />
                </button>

                {isThanks ? (
                  <div className="flex flex-col items-center text-center">
                    <Dialog.Title className="text-[22px] font-semibold leading-8">{t('donate.thanks')}</Dialog.Title>
                    <p className="mb-5 mt-1 whitespace-pre-line text-sm text-gray-600 dark:text-gray-300">{t('donate.thanksDetail')}</p>
                    {lastSupport && (
                      <KeepsakeCard ref={cardRef} {...keepsakeOf(lastSupport)} edition={edition} date={lastSupport.at} stats={stats} />
                    )}
                    <div className="mt-6 flex gap-3">
                      <button type="button" className={OUTLINE_BUTTON} onClick={onSaveCard} disabled={isSaving}>
                        {t('donate.saveCard')}
                      </button>
                      <button ref={doneRef} type="button" className={PRIMARY_BUTTON} onClick={onClose}>
                        {t('donate.done')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <Dialog.Title className="px-4 text-center text-[22px] font-semibold leading-8">
                      {scene ? t(`donate.scenes.${scene.type}.title`, scene.values) : t('donate.manual.title')}
                    </Dialog.Title>
                    <p className="mt-1 text-center text-sm text-gray-600 dark:text-gray-300">
                      {scene ? t(`donate.scenes.${scene.type}.detail`, scene.values) : t('donate.manual.detail')}
                    </p>
                    <p className="mt-4 whitespace-pre-line text-center text-[15px] leading-6">
                      {t(isSupporter ? 'donate.askAgain' : 'donate.ask')}
                    </p>

                    <RadioGroup
                      value={amount}
                      onChange={(value: Amount) => {
                        setAmount(value)
                        record('amount', value)
                      }}
                      className="mt-5 flex justify-center gap-2"
                    >
                      <RadioGroup.Label className="sr-only">{t('donate.chooseAmount')}</RadioGroup.Label>
                      {AMOUNTS.map((option) => (
                        <RadioGroup.Option
                          key={option}
                          value={option}
                          className={({ checked }) =>
                            `${styles.key} ${
                              checked
                                ? `${styles.pressed} bg-indigo-500 text-white`
                                : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600'
                            } flex h-12 min-w-[3rem] cursor-pointer items-center justify-center rounded-lg px-2 pb-1 text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-800`
                          }
                        >
                          {option === 'custom' ? <span className="text-sm">{t('donate.custom')}</span> : option}
                        </RadioGroup.Option>
                      ))}
                    </RadioGroup>
                    <p className="mt-2.5 text-center text-xs text-gray-500 dark:text-gray-400">{t(`donate.amounts.${amount}`)}</p>

                    <div className="mt-4 flex justify-center gap-4">
                      <QrCode
                        image={QR_CODES[amount][0]}
                        name={t('donate.alipay')}
                        icon={<IconAlipay className="h-4 w-4 text-[#1677ff]" />}
                      />
                      <QrCode
                        image={QR_CODES[amount][1]}
                        name={t('donate.weChat')}
                        icon={<IconWechat className="h-4 w-4 text-[#07c160]" />}
                      />
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-3">
                      <button ref={laterRef} type="button" className={`-ml-3 ${GHOST_BUTTON}`} onClick={onClose}>
                        {t(scene ? 'donate.later' : 'common.close')}
                      </button>
                      <button type="button" className={`!h-10 !px-4 ${PRIMARY_BUTTON}`} onClick={onConfirm}>
                        {t('donate.confirm')}
                      </button>
                    </div>
                    {isSupporter && !scene && (
                      <button
                        type="button"
                        className="mx-auto mt-3 block rounded text-xs text-gray-500 hover:text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-gray-400 dark:hover:text-gray-100"
                        onClick={() => {
                          record('open-card')
                          setIsThanks(true)
                        }}
                      >
                        {t('donate.openCard')}
                      </button>
                    )}
                    {offersMute && (
                      <button
                        type="button"
                        className="mx-auto mt-3 block rounded text-xs text-gray-500 hover:text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-gray-400 dark:hover:text-gray-100"
                        onClick={onMute}
                      >
                        {t('donate.mute', { days: RULES.muteDays })}
                      </button>
                    )}
                  </>
                )}
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition.Root>
  )
}

function QrCode({ image, name, icon }: { image: string; name: string; icon: JSX.Element }) {
  return (
    <figure className="flex flex-col items-center gap-2">
      {/* The codes need a white edge to scan, also in the dark. */}
      <div className="rounded-xl border border-gray-200 bg-white p-2 dark:border-transparent">
        <img src={image} alt={name} className="h-40 w-40" />
      </div>
      <figcaption className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300">
        {icon}
        {name}
      </figcaption>
    </figure>
  )
}
