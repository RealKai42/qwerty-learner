import KeepsakeCard from './KeepsakeCard'
import type { Amount } from './amounts'
import { AMOUNTS, DEFAULT_AMOUNT, MILESTONE_AMOUNT, QR_CODES, isSpecialAmount } from './amounts'
import { townArt, townNight } from './art/dialog.js'
import { drawKeepsake, toPng } from './art/picture'
import { pickWords } from './art/words.js'
import { loadDonationFonts } from './fonts'
import styles from './index.module.css'
import type { Keepsake } from './keepsake'
import { keepsakeOf, pickDesign, randomSeed } from './keepsake'
import type { PracticeStats } from './rules'
import { RULES } from './rules'
import { readPracticeStats, readPracticedWords } from './stats'
import type { DonationDialogState } from './store'
import { donationDialogAtom, donationHistoryAtom } from './store'
import { GHOST_BUTTON, ICON_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import { DEMO_WORDS, demoStatsAtom } from '@/demo/donationDemo'
import { recordDonationAction } from '@/utils'
import type { DonationEvent } from '@/utils'
import { Dialog, RadioGroup, Transition } from '@headlessui/react'
import dayjs from 'dayjs'
import { useAtom, useAtomValue } from 'jotai'
import type { KeyboardEvent } from 'react'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconAlipay from '~icons/tabler/brand-alipay'
import IconWechat from '~icons/tabler/brand-wechat'
import IconChevronDown from '~icons/tabler/chevron-down'
import IconX from '~icons/tabler/x'

/** Enter and Space do nothing for this long after an invitation appears, in milliseconds. */
const KEY_GRACE_TIME = 600
const GOODBYE_TIME = 2400
const PREPARE_DELAY = 500
const PROJECT_START = '2021-01-21'

const NO_STATS: PracticeStats = { chapters: 0, words: 0, practiceDays: 0, streak: 0 }

/** The town in the dialog only grows with practice. The pictures are the ones that change every time. */
const toTown = ({ practiceDays, words }: PracticeStats) => ({ days: practiceDays, words, theme: 0, seed: 'you' })

type Content = { dialog: DonationDialogState; stats: PracticeStats }

export default function DonationDialog() {
  const [dialog, setDialog] = useAtom(donationDialogAtom)
  // The content stays while the dialog fades out.
  const [content, setContent] = useState<Content | null>(null)
  const demoStats = useAtomValue(demoStatsAtom)
  const [goodbye, setGoodbye] = useState<PracticeStats | null>(null)

  useEffect(() => {
    if (!dialog) return
    setGoodbye(null)
    // An invitation knows the numbers and has loaded the fonts. It must not wait, or it could appear over the next chapter.
    if (dialog.stats) {
      setContent({ dialog, stats: dialog.stats })
      return
    }
    let isGone = false
    Promise.all([demoStats ?? readPracticeStats().catch(() => NO_STATS), loadDonationFonts()]).then(([stats]) => {
      if (!isGone) setContent({ dialog, stats })
    })
    return () => {
      isGone = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
          {...content.dialog}
          stats={content.stats}
          isOpen={dialog === content.dialog}
          close={() => setDialog(null)}
          onLeaveWithoutSupport={() => setGoodbye(content.stats)}
          onLeft={() => setContent(null)}
        />
      )}
      {goodbye && <Goodbye stats={goodbye} />}
    </>
  )
}

type DialogContentProps = DonationDialogState & {
  stats: PracticeStats
  isOpen: boolean
  close: () => void
  onLeaveWithoutSupport: () => void
  /** The dialog has faded out. */
  onLeft: () => void
}

function DialogContent({ source, scene, stats, isOpen, close, onLeaveWithoutSupport, onLeft }: DialogContentProps) {
  const demoStats = useAtomValue(demoStatsAtom)
  const { t } = useTranslation()
  const [history, setHistory] = useAtom(donationHistoryAtom)
  const [isThanks, setIsThanks] = useState(false)
  // The dialog keeps its words when the user becomes a supporter in it.
  const [{ isSupporter, defaultAmount, offersMute }] = useState(() => ({
    isSupporter: history.supports.length > 0,
    defaultAmount: history.supports.at(-1)?.amount ?? (scene?.isMajor ? MILESTONE_AMOUNT : DEFAULT_AMOUNT),
    offersMute: scene !== undefined && history.dismissals >= RULES.offerMuteAfter,
  }))
  const [amount, setAmount] = useState<Amount>(defaultAmount)
  // Choosing the words takes a moment, so it happens before the thanks need them, and after the dialog has faded in.
  const [prepared] = useState(() => {
    const seed = randomSeed()
    const usedWords = history.supports.flatMap(({ keepsake }) => keepsake?.picks?.slice(0, 1) ?? [])
    const picks = new Promise((resolve) => setTimeout(resolve, PREPARE_DELAY))
      .then(() => (demoStats ? DEMO_WORDS : readPracticedWords()))
      .then((words) => pickWords(words, seed, usedWords))
      .catch((): string[] => [])
    return { seed, picks }
  })

  const laterRef = useRef<HTMLButtonElement>(null)
  const shownAtRef = useRef(Date.now())
  const isRecordedRef = useRef(false)
  const isConfirmedRef = useRef(false)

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onClose = () => {
    if (!isThanks) {
      record('close')
      if (source === 'invite') setHistory((old) => ({ ...old, dismissals: old.dismissals + 1 }))
      onLeaveWithoutSupport()
    }
    close()
  }

  const onMute = () => {
    record('mute')
    setHistory((old) => ({ ...old, mutedUntil: dayjs().add(RULES.muteDays, 'day').valueOf() }))
    onLeaveWithoutSupport()
    close()
  }

  const onConfirm = async () => {
    // A double click is one donation.
    if (isConfirmedRef.current) return
    isConfirmedRef.current = true
    record('confirm')
    const seed = prepared.seed
    const picks = await prepared.picks
    const design = pickDesign(history.supports, picks.length > 0)
    const keepsake: Keepsake = { design, seed, days: stats.practiceDays, words: stats.words }
    if (design === 'word') keepsake.picks = picks
    setHistory((old) => ({
      ...old,
      supports: [...old.supports, { at: Date.now(), amount, keepsake }],
      dismissals: 0,
      mutedUntil: undefined,
    }))
    setIsThanks(true)
  }

  const onKeyDownCapture = (e: KeyboardEvent) => {
    // This key was meant for the results, which the invitation has just covered.
    if (scene && (e.key === 'Enter' || e.key === ' ') && Date.now() - shownAtRef.current < KEY_GRACE_TIME) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  const isNight = isSpecialAmount(amount)
  const art = useMemo(() => townArt(toTown(stats), isNight), [stats, isNight])
  const manualTexts = stats.words > 0 ? 'donate.scenes.words' : 'donate.manual'
  const texts = scene ? `donate.scenes.${scene.type}` : manualTexts
  const values = scene?.values ?? { words: stats.words, days: stats.practiceDays }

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
              enter="ease-out duration-300 motion-reduce:transition-none"
              enterFrom="opacity-0 translate-y-3 scale-[0.97]"
              enterTo="opacity-100 translate-y-0 scale-100"
              leave="ease-in duration-150"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-[0.98]"
            >
              <Dialog.Panel className="relative w-[460px] rounded-[22px] bg-white text-gray-900 shadow-2xl dark:bg-gray-800 dark:text-gray-100 min-[850px]:w-[800px]">
                {isThanks ? (
                  <Thanks stats={stats} onSave={() => record('save-card')} onClose={onClose} />
                ) : (
                  <>
                    {/* It stays in view when a low window scrolls the dialog. */}
                    <div className="sticky top-3 z-10 flex h-0 justify-end pr-3">
                      <button
                        type="button"
                        className={`mt-3 bg-white dark:bg-gray-800 ${ICON_BUTTON}`}
                        onClick={onClose}
                        aria-label={t('common.close')}
                      >
                        <IconX className="h-5 w-5" />
                      </button>
                    </div>
                    <div className="grid min-h-[548px] overflow-hidden rounded-[22px] min-[850px]:grid-cols-[340px_460px]">
                      <div
                        aria-hidden
                        className="relative h-24 overflow-hidden min-[850px]:h-full [&>svg]:absolute [&>svg]:h-full [&>svg]:w-full"
                        dangerouslySetInnerHTML={{ __html: art }}
                      />
                      <div className="flex flex-col px-8 pb-5 pt-[26px]">
                        <Dialog.Title
                          className={`text-[25px] font-semibold leading-[1.35] min-[850px]:pr-6 ${
                            // The font of the title only has the characters of the fixed texts.
                            scene?.type === 'dictionary' ? '' : styles.title
                          }`}
                        >
                          {t(`${texts}.title`, values)}
                        </Dialog.Title>
                        <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-300">{t(`${texts}.detail`, values)}</p>
                        <Reasons isSupporter={isSupporter} />

                        <RadioGroup
                          value={amount}
                          onChange={(value: Amount) => {
                            setAmount(value)
                            record('amount', value)
                          }}
                          className="mt-[15px] grid grid-cols-6 gap-[7px]"
                        >
                          <RadioGroup.Label className="sr-only">{t('donate.chooseAmount')}</RadioGroup.Label>
                          {AMOUNTS.map((option) => (
                            <RadioGroup.Option
                              key={option}
                              value={option}
                              className={({ checked }) =>
                                `${
                                  checked
                                    ? 'bg-[#FFC94D] text-[#3a2a00] shadow-[0_0_0_4px_#ffc94d40,0_0_24px_#ffc94d90]'
                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600'
                                } flex h-11 cursor-pointer items-center justify-center whitespace-nowrap rounded-b-[5px] rounded-t-xl text-base font-semibold transition-[background-color,box-shadow] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-800`
                              }
                            >
                              {option === 'custom' ? t('donate.custom') : option}
                            </RadioGroup.Option>
                          ))}
                        </RadioGroup>
                        <p className="mt-[7px] text-[13px] leading-5 text-gray-600 dark:text-gray-300">{t(`donate.amounts.${amount}`)}</p>

                        <div className="mt-2 flex gap-5">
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
                        <p className="mt-2 text-[13px] leading-5 text-gray-600 dark:text-gray-300">{t('donate.hint')}</p>

                        <div className="mt-auto flex items-center pt-2">
                          <button ref={laterRef} type="button" className={`-ml-3.5 !h-10 ${GHOST_BUTTON}`} onClick={onClose}>
                            {t(scene ? 'donate.later' : 'common.close')}
                          </button>
                          {isSupporter && !scene && (
                            <button
                              type="button"
                              className={`!h-10 ${GHOST_BUTTON}`}
                              onClick={() => {
                                record('open-card')
                                setIsThanks(true)
                              }}
                            >
                              {t('donate.openCard')}
                            </button>
                          )}
                          {offersMute && (
                            <button type="button" className={`!h-10 ${GHOST_BUTTON}`} onClick={onMute}>
                              {t('donate.mute', { days: RULES.muteDays })}
                            </button>
                          )}
                          <button type="button" className={`ml-auto !h-10 !px-5 !text-[15px] ${PRIMARY_BUTTON}`} onClick={onConfirm}>
                            {t('donate.confirm')}
                          </button>
                        </div>
                      </div>
                    </div>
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

/** Why the project needs donations, in the words of its author. */
function Reasons({ isSupporter }: { isSupporter: boolean }) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const principle = t('donate.principle', { days: dayjs().diff(PROJECT_START, 'day') })
  const toggle = (
    <button
      type="button"
      aria-expanded={isOpen}
      className="inline-flex items-center gap-0.5 whitespace-nowrap rounded align-baseline text-[13px] text-gray-500 underline decoration-gray-300 underline-offset-4 hover:text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-gray-400 dark:decoration-gray-600 dark:hover:text-gray-100"
      onClick={() => setIsOpen((old) => !old)}
    >
      {t('donate.use')}
      <IconChevronDown className={`h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
    </button>
  )
  return (
    <div className="mt-3 text-[15px] leading-[1.6]">
      {isSupporter ? (
        <p className="whitespace-pre-line">
          {t('donate.askAgain')} {toggle}
        </p>
      ) : (
        <>
          <p className="font-medium tabular-nums">{principle}</p>
          <p className="mt-1.5 text-gray-600 dark:text-gray-300">
            {t('donate.cost')} {toggle}
          </p>
        </>
      )}
      {isOpen && (
        <div className="mt-2 space-y-1 rounded-lg bg-gray-100 px-3 py-2 text-[13px] leading-[1.7] text-gray-600 dark:bg-gray-700 dark:text-gray-200">
          {isSupporter && (
            <>
              <p>{principle}</p>
              <p>{t('donate.cost')}</p>
            </>
          )}
          <p>{t('donate.useDetail')}</p>
        </div>
      )}
    </div>
  )
}

type ThanksProps = {
  stats: PracticeStats
  onSave: () => void
  onClose: () => void
}

const NIGHT_BUTTON =
  'flex h-10 items-center justify-center whitespace-nowrap rounded-[10px] px-[18px] text-[15px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC94D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1B1D4F] disabled:opacity-60'

/** The town at night lights up its windows, and the picture of the last donation comes in. */
function Thanks({ stats, onSave, onClose }: ThanksProps) {
  const { t } = useTranslation()
  const [history] = useAtom(donationHistoryAtom)
  const [saving, setSaving] = useState<'no' | 'yes' | 'failed'>('no')
  const doneRef = useRef<HTMLButtonElement>(null)
  useEffect(() => doneRef.current?.focus(), [])

  const support = history.supports.at(-1)
  const isSpecial = isSpecialAmount(support?.amount)
  const night = useMemo(() => townNight(toTown(stats), isSpecial), [stats, isSpecial])
  const card = useMemo(() => {
    if (!support) return null
    const keepsake = keepsakeOf(support, stats)
    return { keepsake, picture: drawKeepsake(keepsake, isSpecial, support.at) }
  }, [support, stats, isSpecial])

  const onSaveCard = async () => {
    if (!card) return
    setSaving('yes')
    try {
      const [png, { saveAs }] = await Promise.all([toPng(card.picture), import('file-saver')])
      saveAs(png, 'Qwerty-Learner-thanks.png')
      onSave()
      setSaving('no')
    } catch {
      setSaving('failed')
    }
  }

  return (
    <div
      className={`${styles.play} relative grid min-h-[548px] overflow-hidden rounded-[22px] bg-[#1B1D4F] text-white min-[850px]:grid-cols-[1fr_364px]`}
    >
      <div
        aria-hidden
        className="absolute inset-0 [&>svg]:h-full [&>svg]:w-full max-[850px]:[&>svg]:object-cover"
        dangerouslySetInnerHTML={{ __html: night }}
      />
      <button
        type="button"
        className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-md text-white/75 transition-colors hover:bg-white/20 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC94D]"
        onClick={onClose}
        aria-label={t('common.close')}
      >
        <IconX className="h-5 w-5" />
      </button>

      <div className="relative flex flex-col px-10 pb-[22px] pt-10 min-[850px]:pb-[34px] min-[850px]:pr-0">
        <Dialog.Title className={`text-[38px] font-semibold leading-[1.35] [&:lang(en)]:text-[28px] ${styles.title}`}>
          {t('donate.thanks')}
        </Dialog.Title>
        <p className="mt-3 whitespace-pre-line text-[15px] leading-[1.75] text-white/90">{t('donate.thanksDetail')}</p>
        <div className="mt-5">
          {saving === 'failed' && (
            <p role="alert" className="mb-2 text-sm text-[#FFD261]">
              {t('donate.saveFailed')}
            </p>
          )}
          <div className="flex gap-2.5">
            <button
              type="button"
              className={`${NIGHT_BUTTON} bg-white text-gray-900 hover:bg-gray-200`}
              onClick={onSaveCard}
              disabled={saving === 'yes'}
            >
              {t('donate.saveCard')}
            </button>
            <button ref={doneRef} type="button" className={`${NIGHT_BUTTON} bg-white/20 hover:bg-white/30`} onClick={onClose}>
              {t('donate.done')}
            </button>
          </div>
        </div>
      </div>

      {card && (
        <div className={`${styles.picture} relative mx-auto mb-7 self-center min-[850px]:mb-0 min-[850px]:ml-0`}>
          <KeepsakeCard {...card} edition={isSpecial ? 'special' : 'standard'} />
        </div>
      )}
    </div>
  )
}

/** A short word for people who leave without a donation. It does not take the focus or the keys. */
function Goodbye({ stats }: { stats: PracticeStats }) {
  const { t } = useTranslation()
  const art = useMemo(() => townArt(toTown(stats), true), [stats])
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      <div
        role="status"
        className={`${styles.goodbye} flex items-center gap-3 rounded-2xl bg-white py-2.5 pl-3.5 pr-[22px] text-[15px] text-gray-900 shadow-[0_10px_34px_rgb(16_12_50/0.24)] dark:bg-gray-800 dark:text-gray-100`}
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
  return (
    <figure className="flex flex-col items-center gap-[5px]">
      {/* The codes need a white edge to scan, also in the dark. */}
      <div className="rounded-[14px] border border-gray-200 bg-white p-[7px] dark:border-transparent">
        <img src={image} alt={name} className="h-40 w-40" />
      </div>
      <figcaption className="flex items-center gap-1.5 text-[13px] leading-[18px] text-gray-600 dark:text-gray-300">
        {icon}
        {name}
      </figcaption>
    </figure>
  )
}
