import KeepsakeCard from './KeepsakeCard'
import { isSpecialAmount } from './amounts'
import { townNight } from './art/dialog.js'
import { drawKeepsake, toPng } from './art/picture'
import styles from './index.module.css'
import { keepsakeOf } from './keepsake'
import { savePicture } from './phone/savePicture'
import type { Reason } from './reasons'
import type { PracticeStats } from './rules'
import { donationHistoryAtom } from './store'
import { toTown } from './town'
import { useIsPhone } from '@/hooks/useIsPhone'
import { useIsTouchDevice } from '@/hooks/useNeedsKeyboard'
import { toDataUrl } from '@/utils/toDataUrl'
import { Dialog } from '@headlessui/react'
import { useAtom } from 'jotai'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconX from '~icons/tabler/x'

type ThanksProps = {
  /** None for people who were supporters before. */
  reason?: Reason
  stats: PracticeStats
  onSave: () => void
  onClose: () => void
}

const NIGHT_BUTTON =
  'flex h-10 phone:h-12 phone:px-5 phone:text-[17px] items-center justify-center whitespace-nowrap rounded-[10px] px-[18px] text-[15px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC94D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1B1D4F] disabled:opacity-60'

const FILE_NAME = 'Qwerty-Learner-thanks.png'
/** Drawing it takes a moment, in milliseconds. */
const PREPARE_DELAY = 600
const toFile = async (picture: string) => new File([await toPng(picture)], FILE_NAME, { type: 'image/png' })

/** The town at night lights up its windows, and the picture of the last donation comes in. */
export default function Thanks({ reason, stats, onSave, onClose }: ThanksProps) {
  const { t } = useTranslation()
  const [history] = useAtom(donationHistoryAtom)
  const isTouchDevice = useIsTouchDevice()
  const [pngUrl, setPngUrl] = useState<string>()
  const [saving, setSaving] = useState<'no' | 'yes' | 'failed' | 'saved' | 'press'>('no')
  /** On a phone, the picture is ready before the button is pressed, because an iPhone only shares a file in the click itself. */
  const isPhone = useIsPhone()
  const fileRef = useRef<File>()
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

  useEffect(() => {
    if (!isPhone || !card) return
    fileRef.current = undefined
    let isGone = false
    // The picture comes in first.
    const timer = window.setTimeout(() => {
      toFile(card.picture).then(
        (file) => {
          if (!isGone) fileRef.current = file
        },
        // The button tries again.
        () => undefined,
      )
    }, PREPARE_DELAY)
    return () => {
      isGone = true
      window.clearTimeout(timer)
    }
  }, [isPhone, card])

  const saveOnPhone = async (picture: string) => {
    fileRef.current ??= await toFile(picture)
    const file = fileRef.current
    const result = await savePicture(file)
    if (result === 'closed') return setSaving(pngUrl ? 'saved' : 'no')
    // Where the button does not reach the photos, a long press on an image does.
    setPngUrl(await toDataUrl(file))
    onSave()
    setSaving(result)
  }

  const onSaveCard = async () => {
    if (!card) return
    setSaving('yes')
    try {
      if (isPhone) return await saveOnPhone(card.picture)
      if (isTouchDevice) {
        // The browsers inside other apps cannot download, but every phone can save an image with a long press.
        setPngUrl(await toDataUrl(await toPng(card.picture)))
      } else {
        const [png, { saveAs }] = await Promise.all([toPng(card.picture), import('file-saver')])
        saveAs(png, FILE_NAME)
      }
      onSave()
      setSaving('no')
    } catch {
      setSaving('failed')
    }
  }

  return (
    <div
      className={`${styles.play} relative grid min-h-[548px] overflow-hidden rounded-[22px] bg-[#1B1D4F] text-white phone:rounded-none low:phone:min-h-0 low:phone:grid-cols-[1fr_auto] big:grid-cols-[1fr_364px]`}
    >
      <div
        aria-hidden
        className="absolute inset-0 [&>svg]:h-full [&>svg]:w-full small:[&>svg]:object-cover"
        dangerouslySetInnerHTML={{ __html: night }}
      />
      <button
        type="button"
        className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-md text-white/75 transition-colors hover:bg-white/20 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC94D] phone:right-1.5 phone:top-1.5 phone:h-11 phone:w-11"
        onClick={onClose}
        aria-label={t('common.close')}
      >
        <IconX className="h-5 w-5" />
      </button>

      <div className="relative flex flex-col px-7 pb-[22px] pt-10 low:phone:px-6 low:phone:pt-8 big:pb-[34px] big:pr-0 min-[480px]:px-10">
        <Dialog.Title
          className={`text-[min(10vw,38px)] font-semibold leading-[1.35] low:phone:text-[28px] [&:lang(en)]:text-[28px] ${styles.title}`}
        >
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
          {pngUrl && saving !== 'failed' && (
            <p role="status" className="mb-2 text-[15px] text-[#FFD261]">
              {t(saving === 'saved' ? 'donate.cardSaved' : 'donate.longPress')}
            </p>
          )}
          <div className="flex gap-2.5">
            {(!pngUrl || saving === 'saved') && (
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
        <div
          className={`${styles.picture} relative mx-auto mb-7 self-center low:phone:mb-0 low:phone:mr-12 big:mb-0 big:ml-0 low:phone:[&>*]:h-60 low:phone:[&>*]:w-[11.25rem]`}
        >
          <KeepsakeCard {...card} pngUrl={pngUrl} edition={isSpecial ? 'special' : 'standard'} />
        </div>
      )}
    </div>
  )
}
