import type { Amount } from './amounts'
import { DEFAULT_AMOUNT, MILESTONE_AMOUNT, SERVER_COST_PER_DAY, isSpecialAmount, toServerDays } from './amounts'
import { pickWords } from './art/words.js'
import type { Keepsake } from './keepsake'
import { pickDesign, randomSeed } from './keepsake'
import { clearPayment } from './payment'
import { pickReason } from './reasons'
import type { PracticeStats } from './rules'
import { RULES, daysBetween } from './rules'
import { readPracticedWords } from './stats'
import type { DonationDialogState } from './store'
import { donationHistoryAtom, readHistory } from './store'
import { toTown } from './town'
import { recordDonationAction } from '@/utils'
import type { DonationEvent } from '@/utils'
import dayjs from 'dayjs'
import { useAtom } from 'jotai'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

const PREPARE_DELAY = 500

export type DonationProps = DonationDialogState & {
  stats: PracticeStats
  isOpen: boolean
  close: () => void
  onLeaveWithoutSupport: () => void
  /** The dialog has faded out. */
  onLeft: () => void
}

/** What the invitation says and what comes of it, for the dialog of a computer and the one of a phone. */
export function useDonation(props: DonationProps) {
  const { source, scene, amount: chosenAmount, payment, stats, isOpen, close, onLeaveWithoutSupport } = props
  const { t } = useTranslation()
  const [history, setHistory] = useAtom(donationHistoryAtom)
  const [isThanks, setIsThanks] = useState(false)
  // The dialog keeps its words when the user becomes a supporter in it.
  const [{ isSupporter, supportedDays, reason, defaultAmount, offersMute }] = useState(() => ({
    isSupporter: history.supports.length > 0,
    supportedDays: daysBetween(history.supports.at(-1)?.at ?? Date.now(), Date.now()),
    reason: payment ? payment.reason : history.supports.length > 0 ? undefined : pickReason(history.lastReason, stats),
    defaultAmount: history.supports.at(-1)?.amount ?? (scene?.isMajor ? MILESTONE_AMOUNT : DEFAULT_AMOUNT),
    offersMute: scene !== undefined && history.dismissals >= RULES.offerMuteAfter,
  }))
  const [amount, setAmount] = useState<Amount>(chosenAmount ?? defaultAmount)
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
    record(payment ? 'return' : 'show')
    if (reason && !payment) setHistory((old) => ({ ...old, lastReason: reason }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const leave = () => {
    clearPayment()
    // "No problem" would sound as if a supporter had not donated.
    if (!isThanks && !isSupporter) onLeaveWithoutSupport()
    close()
  }

  const onClose = () => {
    // The second tap of two comes while the dialog fades out.
    if (!isOpen) return
    if (!isThanks) {
      record('close')
      if (source === 'invite') setHistory((old) => ({ ...old, dismissals: old.dismissals + 1 }))
    }
    leave()
  }

  const onMute = () => {
    if (!isOpen) return
    record('mute')
    setHistory((old) => ({ ...old, mutedUntil: dayjs().add(RULES.muteDays, 'day').valueOf() }))
    leave()
  }

  const onConfirm = async () => {
    // A double click is one donation.
    if (isConfirmedRef.current || !isOpen) return
    isConfirmedRef.current = true
    clearPayment()
    // Two tabs can ask about the same payment.
    if (payment && (readHistory().supports.at(-1)?.at ?? 0) > payment.at) return setIsThanks(true)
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
  const practicedTexts = stats.words > 0 ? 'donate.scenes.words' : 'donate.scenes.sentences'
  const manualTexts = stats.words + stats.sentences > 0 ? practicedTexts : 'donate.manual'
  const texts = scene ? `donate.scenes.${scene.type}` : manualTexts
  const values = scene?.values ?? { words: stats.words, sentences: stats.sentences, days: stats.practiceDays }

  return {
    amount,
    onChooseAmount: (value: Amount) => {
      setAmount(value)
      record('amount', value)
    },
    amountText:
      amount === 'custom'
        ? t('donate.amounts.custom', { perDay: SERVER_COST_PER_DAY })
        : t(isSpecialAmount(amount) ? 'donate.amounts.special' : 'donate.amounts.standard', { amount, days: toServerDays(amount) }),
    title: t(`${texts}.title`, values),
    hasName: scene?.type === 'dictionary',
    town,
    reason,
    supportedDays,
    offersMute,
    /** Supporters who open the dialog on their own can see their picture again. */
    hasPicture: isSupporter && !scene,
    openPicture: () => {
      record('open-card')
      setIsThanks(true)
    },
    isThanks,
    record,
    onClose,
    onMute,
    onConfirm,
    /** The question is about this amount, whatever was chosen since. */
    returnTo: setAmount,
  }
}

export type Donation = ReturnType<typeof useDonation>
