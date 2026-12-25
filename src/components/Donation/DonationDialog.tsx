import KeepsakeCard from './KeepsakeCard'
import PayOnPhone from './PayOnPhone'
import ReasonPicture from './ReasonPicture'
import Story, { ReasonWords } from './Story'
import type { Amount } from './amounts'
import { AMOUNTS, DEFAULT_AMOUNT, MILESTONE_AMOUNT, QR_CODES, SERVER_COST_PER_DAY, isSpecialAmount, toServerDays } from './amounts'
import { townArt, townNight } from './art/dialog.js'
import { drawKeepsake, toDataUrl, toPng } from './art/picture'
import { pickWords } from './art/words.js'
import { loadDonationFonts } from './fonts'
import styles from './index.module.css'
import type { Keepsake } from './keepsake'
import { keepsakeOf, pickDesign, randomSeed } from './keepsake'
import type { Reason } from './reasons'
import { pickReason } from './reasons'
import type { PracticeStats } from './rules'
import { RULES, daysBetween } from './rules'
import { readPracticeStats, readPracticedWords } from './stats'
import type { DonationDialogState } from './store'
import { donationDialogAtom, donationHistoryAtom } from './store'
import { GHOST_BUTTON, ICON_BUTTON, SECONDARY_BUTTON } from '@/components/ui/styles'
import { useIsTouchDevice } from '@/hooks/useNeedsKeyboard'
import { recordDonationAction } from '@/utils'
import type { DonationEvent } from '@/utils'
import { Dialog, RadioGroup, Transition } from '@headlessui/react'
import dayjs from 'dayjs'
import { useAtom, useAtomValue } from 'jotai'
import type { CSSProperties } from 'react'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Trans, useTranslation } from 'react-i18next'
import IconAlipay from '~icons/tabler/brand-alipay'
import IconWechat from '~icons/tabler/brand-wechat'
import IconX from '~icons/tabler/x'

/** Two layouts to choose from, and only for that: ?look=c is the other one. */
const LOOK = new URLSearchParams(window.location.search).get('look') === 'c' ? 'c' : 'b'

const GOODBYE_TIME = 2400
const PREPARE_DELAY = 500

const NO_STATS: PracticeStats = { chapters: 0, words: 0, sentences: 0, practiceDays: 0, streak: 0 }

/** The town in the dialog only grows with practice. The pictures are the ones that change every time. */
const toTown = ({ practiceDays, words }: PracticeStats) => ({ days: practiceDays, words, theme: 0, seed: 'you' })

type Content = { dialog: DonationDialogState; stats: PracticeStats }

export default function DonationDialog() {
  const [dialog, setDialog] = useAtom(donationDialogAtom)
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
      setContent({ dialog, stats: dialog.stats })
      return
    }
    let isGone = false
    Promise.all([readPracticeStats().catch(() => NO_STATS), loadDonationFonts()]).then(([stats]) => {
      if (!isGone) setContent({ dialog, stats })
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

function DialogContent({ source, scene, amount: chosenAmount, stats, isOpen, close, onLeaveWithoutSupport, onLeft }: DialogContentProps) {
  const { t } = useTranslation()
  const isTouchDevice = useIsTouchDevice()
  const [history, setHistory] = useAtom(donationHistoryAtom)
  const [isThanks, setIsThanks] = useState(false)
  // The dialog keeps its words when the user becomes a supporter in it.
  const [{ isSupporter, supportedDays, reason, defaultAmount, offersMute }] = useState(() => ({
    isSupporter: history.supports.length > 0,
    supportedDays: daysBetween(history.supports.at(-1)?.at ?? Date.now(), Date.now()),
    reason: history.supports.length > 0 ? undefined : pickReason(history.lastReason, stats),
    defaultAmount: history.supports.at(-1)?.amount ?? (scene?.isMajor ? MILESTONE_AMOUNT : DEFAULT_AMOUNT),
    offersMute: scene !== undefined && history.dismissals >= RULES.offerMuteAfter,
  }))
  const [amount, setAmount] = useState<Amount>(chosenAmount ?? defaultAmount)
  // The introduction has given the reasons. On a phone, repeating them would push the button to pay out of view.
  const isShort = isTouchDevice && source === 'about'
  const [showsAmounts, setShowsAmounts] = useState(!isShort || chosenAmount === undefined)
  // Choosing the words takes a moment, so it happens before the thanks need them, and after the dialog has faded in.
  const [prepared] = useState(() => {
    const seed = randomSeed()
    const usedWords = history.supports.flatMap(({ keepsake }) => keepsake?.picks?.slice(0, 1) ?? [])
    const picks = new Promise((resolve) => setTimeout(resolve, PREPARE_DELAY))
      .then(readPracticedWords)
      .then((words) => pickWords(words, seed, usedWords))
      .catch((): string[] => [])
    return { seed, picks }
  })

  const amountsRef = useRef<HTMLElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const isRecordedRef = useRef(false)
  const isConfirmedRef = useRef(false)

  const record = (action: DonationEvent['action'], currentAmount = amount) =>
    recordDonationAction({
      action,
      source,
      scene: scene?.type === 'dictionary' || scene?.type === 'article' ? scene.type : scene?.key,
      amount: currentAmount,
      isDefaultAmount: currentAmount === defaultAmount,
      isSupporter,
      reason,
    })

  useEffect(() => {
    // Strict mode runs effects twice.
    if (isRecordedRef.current) return
    isRecordedRef.current = true
    record('show')
    if (reason) setHistory((old) => ({ ...old, lastReason: reason }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const sayGoodbye = () => {
    // "No problem" would sound as if a supporter had not donated.
    if (!isSupporter) onLeaveWithoutSupport()
  }

  const onClose = () => {
    if (!isThanks) {
      record('close')
      if (source === 'invite') setHistory((old) => ({ ...old, dismissals: old.dismissals + 1 }))
      sayGoodbye()
    }
    close()
  }

  const onChangeAmount = () => {
    // The amounts take the place of the button, and its focus.
    flushSync(() => setShowsAmounts(true))
    amountsRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
  }

  const onMute = () => {
    record('mute')
    setHistory((old) => ({ ...old, mutedUntil: dayjs().add(RULES.muteDays, 'day').valueOf() }))
    sayGoodbye()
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

  const town = useMemo(() => toTown(stats), [stats])
  // Most phones cannot practice, so their visitors have no town yet.
  const emptyTexts = isTouchDevice ? 'donate.manualOnPhone' : 'donate.manual'
  const practicedTexts = stats.words > 0 ? 'donate.scenes.words' : 'donate.scenes.sentences'
  const manualTexts = stats.words + stats.sentences > 0 ? practicedTexts : emptyTexts
  const texts = scene ? `donate.scenes.${scene.type}` : manualTexts
  const amountText =
    amount === 'custom'
      ? t('donate.amounts.custom', { perDay: SERVER_COST_PER_DAY })
      : t(isSpecialAmount(amount) ? 'donate.amounts.special' : 'donate.amounts.standard', { days: toServerDays(amount) })
  const hasName = scene?.type === 'dictionary'
  const values = scene?.values ?? { words: stats.words, sentences: stats.sentences, days: stats.practiceDays }
  const title = t(`${texts}.title`, values)
  const codes = (
    <div className="flex justify-between gap-6">
      <QrCode image={QR_CODES[amount][0]} name={t('donate.alipay')} icon={<IconAlipay className="h-4 w-4 text-[#1677ff]" />} />
      <QrCode image={QR_CODES[amount][1]} name={t('donate.weChat')} icon={<IconWechat className="h-4 w-4 text-[#07c160]" />} />
    </div>
  )

  return (
    <Transition.Root appear show={isOpen} as={Fragment} afterLeave={onLeft}>
      {/* No button has the focus at first, because Enter and Space can be meant for the results that an invitation covers. */}
      <Dialog as="div" className="relative z-50" onClose={onClose} initialFocus={panelRef}>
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
              leaveTo="opacity-0 motion-safe:scale-[0.98]"
            >
              <Dialog.Panel
                ref={panelRef}
                tabIndex={-1}
                className="relative w-[460px] rounded-[22px] bg-white text-gray-900 shadow-2xl focus:outline-none dark:bg-gray-800 dark:text-gray-100 min-[850px]:w-[800px]"
              >
                {isThanks ? (
                  <Thanks stats={stats} reason={reason} onSave={() => record('save-card')} onClose={onClose} />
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
                    <div
                      className="grid min-h-[520px] overflow-clip rounded-[22px] min-[850px]:grid-cols-[var(--story)_1fr]"
                      style={{ '--story': LOOK === 'b' ? '360px' : '340px' } as CSSProperties}
                    >
                      {LOOK === 'b' ? (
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
                      ) : (
                        <ReasonPicture
                          reason={isShort ? undefined : reason}
                          stats={stats}
                          town={town}
                          isSpecial={isSpecialAmount(amount)}
                        />
                      )}
                      <div
                        className={`flex min-w-0 flex-col px-5 pt-4 min-[480px]:px-8 min-[850px]:px-9 ${
                          LOOK === 'b' ? 'min-[850px]:pt-9' : 'min-[850px]:pt-[30px]'
                        }`}
                      >
                        {LOOK === 'c' && (
                          <>
                            <Dialog.Title
                              className={`text-2xl font-semibold leading-[1.35] min-[850px]:pr-6 min-[850px]:text-[26px] ${
                                hasName ? 'line-clamp-2 break-words' : styles.title
                              }`}
                            >
                              {title}
                            </Dialog.Title>
                            {!isShort && (
                              <p className="mt-2 text-[15px] leading-[1.7] text-gray-600 dark:text-gray-300">
                                <ReasonWords reason={reason} supportedDays={supportedDays} hasCard />
                              </p>
                            )}
                          </>
                        )}
                        {showsAmounts && (
                          <RadioGroup
                            ref={amountsRef}
                            value={amount}
                            onChange={(value: Amount) => {
                              setAmount(value)
                              record('amount', value)
                            }}
                            className={LOOK === 'c' ? 'mt-5' : ''}
                          >
                            <RadioGroup.Label
                              className={
                                LOOK === 'c'
                                  ? 'sr-only'
                                  : 'sr-only min-[850px]:not-sr-only min-[850px]:text-[17px] min-[850px]:font-semibold'
                              }
                            >
                              {t('donate.chooseAmount')}
                            </RadioGroup.Label>
                            <div
                              className={`grid grid-cols-6 gap-2 max-[480px]:gap-1.5 ${
                                LOOK === 'c' ? '' : 'min-[850px]:mt-3.5 min-[850px]:grid-cols-3'
                              }`}
                            >
                              {AMOUNTS.map((option) => (
                                <RadioGroup.Option
                                  key={option}
                                  value={option}
                                  className={({ checked }) =>
                                    `${
                                      checked
                                        ? 'bg-[#FFC94D] text-[#3a2a00]'
                                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600'
                                    } flex h-11 cursor-pointer items-center justify-center whitespace-nowrap rounded-xl text-base font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-800 max-[340px]:text-[13px]`
                                  }
                                >
                                  {option === 'custom' ? t('donate.custom') : <Yuan amount={option} />}
                                </RadioGroup.Option>
                              ))}
                            </div>
                          </RadioGroup>
                        )}
                        {showsAmounts ? (
                          <p className="mt-2.5 text-[15px] leading-6 text-gray-600 dark:text-gray-300">{amountText}</p>
                        ) : (
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-[15px] leading-6 text-gray-600 dark:text-gray-300">
                              {amount !== 'custom' && (
                                <strong className="block text-xl font-semibold text-gray-900 dark:text-gray-100">
                                  <Yuan amount={amount} />
                                </strong>
                              )}
                              {amountText}
                            </p>
                            <button type="button" className={`-mr-3.5 !h-11 shrink-0 ${GHOST_BUTTON}`} onClick={onChangeAmount}>
                              {t('donate.changeAmount')}
                            </button>
                          </div>
                        )}

                        {isTouchDevice ? (
                          <PayOnPhone amount={amount} codes={codes} onAction={record} />
                        ) : (
                          <div className="mt-5">{codes}</div>
                        )}
                        <p className="mt-3 text-[13px] leading-5 text-gray-500 dark:text-gray-400">{t('donate.hint')}</p>

                        {/* It stays in view too. */}
                        <div className="sticky bottom-0 mt-auto flex items-center bg-white pb-5 pt-4 dark:bg-gray-800">
                          <button type="button" className={`-ml-3.5 !h-10 ${GHOST_BUTTON}`} onClick={onClose}>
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
                          <button
                            type="button"
                            className={`ml-auto !h-10 !rounded-[10px] !px-5 !text-[15px] dark:!bg-gray-700 dark:hover:!bg-gray-600 ${SECONDARY_BUTTON}`}
                            onClick={onConfirm}
                          >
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

/** An amount with a small unit. */
function Yuan({ amount }: { amount: number }) {
  return (
    <span>
      <Trans i18nKey="donate.yuan" values={{ amount }} components={{ unit: <span className="text-[13px] font-medium" /> }} />
    </span>
  )
}

type ThanksProps = {
  /** None for people who were supporters before. */
  reason?: Reason
  stats: PracticeStats
  onSave: () => void
  onClose: () => void
}

const NIGHT_BUTTON =
  'flex h-10 items-center justify-center whitespace-nowrap rounded-[10px] px-[18px] text-[15px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC94D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1B1D4F] disabled:opacity-60'

/** The town at night lights up its windows, and the picture of the last donation comes in. */
function Thanks({ reason, stats, onSave, onClose }: ThanksProps) {
  const { t } = useTranslation()
  const [history] = useAtom(donationHistoryAtom)
  const isTouchDevice = useIsTouchDevice()
  const [pngUrl, setPngUrl] = useState<string>()
  const [saving, setSaving] = useState<'no' | 'yes' | 'failed'>('no')
  const doneRef = useRef<HTMLButtonElement>(null)
  useEffect(() => doneRef.current?.focus(), [])

  const support = history.supports.at(-1)
  const isSpecial = isSpecialAmount(support?.amount)
  const night = useMemo(
    () => townNight(toTown(stats), isSpecial, reason === 'light' ? { on: true } : undefined),
    [stats, isSpecial, reason],
  )
  const card = useMemo(() => {
    if (!support) return null
    const keepsake = keepsakeOf(support, stats)
    return { keepsake, picture: drawKeepsake(keepsake, isSpecial, support.at) }
  }, [support, stats, isSpecial])

  const onSaveCard = async () => {
    if (!card) return
    setSaving('yes')
    try {
      if (isTouchDevice) {
        // The browsers inside other apps cannot download, but every phone can save an image with a long press.
        setPngUrl(await toDataUrl(await toPng(card.picture)))
      } else {
        const [png, { saveAs }] = await Promise.all([toPng(card.picture), import('file-saver')])
        saveAs(png, 'Qwerty-Learner-thanks.png')
      }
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

      <div className="relative flex flex-col px-7 pb-[22px] pt-10 min-[480px]:px-10 min-[850px]:pb-[34px] min-[850px]:pr-0">
        <Dialog.Title className={`text-[min(10vw,38px)] font-semibold leading-[1.35] [&:lang(en)]:text-[28px] ${styles.title}`}>
          {t('donate.thanks')}
        </Dialog.Title>
        <p className="mt-3 whitespace-pre-line text-[15px] leading-[1.75] text-white/90">
          {t(`donate.reasons.${reason ?? 'again'}.thanks`)}
        </p>
        <div className="mt-5">
          {saving === 'failed' && (
            <p role="alert" className="mb-2 text-sm text-[#FFD261]">
              {t('donate.saveFailed')}
            </p>
          )}
          {pngUrl && (
            <p role="status" className="mb-2 text-[15px] text-[#FFD261]">
              {t('donate.longPress')}
            </p>
          )}
          <div className="flex gap-2.5">
            {!pngUrl && (
              <button
                type="button"
                className={`${NIGHT_BUTTON} bg-white text-gray-900 hover:bg-gray-200`}
                onClick={onSaveCard}
                disabled={saving === 'yes'}
              >
                {t('donate.saveCard')}
              </button>
            )}
            <button ref={doneRef} type="button" className={`${NIGHT_BUTTON} bg-white/20 hover:bg-white/30`} onClick={onClose}>
              {t('donate.done')}
            </button>
          </div>
        </div>
      </div>

      {card && (
        <div className={`${styles.picture} relative mx-auto mb-7 self-center min-[850px]:mb-0 min-[850px]:ml-0`}>
          <KeepsakeCard {...card} pngUrl={pngUrl} edition={isSpecial ? 'special' : 'standard'} />
        </div>
      )}
    </div>
  )
}

/** A short word for people who leave without a donation. It does not take the focus or the keys. */
function Goodbye({ stats }: { stats: PracticeStats }) {
  const { t } = useTranslation()
  const art = useMemo(() => townArt(toTown(stats), { night: true, beacon: true }), [stats])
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
  const { t } = useTranslation()
  return (
    <figure className="min-w-0 max-w-[168px] flex-1">
      {/* The codes need a white edge to scan, also in the dark. */}
      <img src={image} alt={name} className="aspect-square w-full bg-white dark:rounded-xl dark:p-2.5" />
      <figcaption className="mt-2 flex items-center justify-center gap-1.5 text-sm leading-[18px] text-gray-600 dark:text-gray-300">
        {icon}
        {t('donate.scanWith', { name })}
      </figcaption>
    </figure>
  )
}
