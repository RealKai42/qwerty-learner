import type { Amount } from '../amounts'
import type { PayCode } from './payCode'
import { drawPayCode } from './payCode'
import { opensMenu, savePicture } from './savePicture'
import { FOOTER, LOW_FOOTER } from './styles'
import { SheetHeader } from '@/components/phone/Sheet'
import { PHONE_PRIMARY_BUTTON } from '@/components/phone/styles'
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

type WeChatStepProps = {
  amount: Amount
  onClose: () => void
  /** The code is in view. */
  onDrawn: () => void
  /** The code is on its way to the photos. */
  onSaved: () => void
  /** The other ways on, below the button. */
  others: ReactNode
}

/** WeChat takes the code from the photos of the same phone, so that is where it has to go. */
export default function WeChatStep({ amount, onClose, onDrawn, onSaved, others }: WeChatStepProps) {
  const { t } = useTranslation()
  const isCustom = amount === 'custom'
  const label = isCustom ? 'Qwerty Learner' : t('donate.phone.codeLabel', { amount })
  const [code, setCode] = useState<PayCode>()
  const [attempt, setAttempt] = useState(0)
  const [isFailed, setIsFailed] = useState(false)
  const [saving, setSaving] = useState<'idle' | 'saved' | 'press'>('idle')
  const imageRef = useRef<HTMLImageElement>(null)

  // It is ready before the button is pressed, because an iPhone only shares a file in the click itself.
  useEffect(() => {
    let isGone = false
    setIsFailed(false)
    drawPayCode(amount, label).then(
      (picture) => !isGone && setCode(picture),
      () => !isGone && setIsFailed(true),
    )
    return () => {
      isGone = true
    }
  }, [amount, label, attempt])

  const onSave = async () => {
    if (!code) return
    const result = await savePicture(code.file)
    if (result === 'closed') return
    setSaving(result)
    // On a low screen, the picture to press can be out of view.
    if (result === 'press') imageRef.current?.scrollIntoView({ block: 'nearest' })
    onSaved()
  }

  const first =
    saving === 'press'
      ? 'donate.phone.stepPress'
      : saving === 'saved'
        ? 'donate.phone.stepSaved'
        : opensMenu
          ? 'donate.phone.stepSaveInMenu'
          : 'donate.phone.stepSave'
  return (
    <>
      <SheetHeader title={isCustom ? t('donate.phone.payWithWeChat') : t('donate.phone.weChatTitle', { amount })} onClose={onClose} />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-gutter pt-2 low:flex low:gap-6">
        <div className="mx-auto w-[min(13.25rem,38dvh)] shrink-0 overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-transparent low:mx-0 low:w-[min(12rem,50dvh)]">
          <div className="flex aspect-1210/1260 items-center justify-center">
            {code && (
              <img
                ref={imageRef}
                src={code.url}
                alt={label}
                width={code.width}
                height={code.height}
                onLoad={onDrawn}
                className="h-full w-full object-contain"
              />
            )}
            {isFailed && (
              <p role="alert" className="px-4 text-center text-[15px] leading-[22px] whitespace-pre-line text-gray-800">
                {t('donate.phone.codeFailed')}
              </p>
            )}
          </div>
        </div>
        <ol className="space-y-2.5 pt-4 pb-1 text-[15px] leading-[22px] text-gray-800 dark:text-gray-200 low:my-auto low:pt-0">
          {[first, 'donate.phone.stepScan', 'donate.phone.stepReturn'].map((step, index) => (
            <li key={index} className="flex gap-2.5">
              <span
                aria-hidden
                className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[13px] font-semibold text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300"
              >
                {index + 1}
              </span>
              {index === 0 ? (
                <span role="status" className={saving === 'idle' ? '' : 'font-medium text-indigo-600 dark:text-indigo-300'}>
                  {t(step)}
                </span>
              ) : (
                <span>{t(step)}</span>
              )}
            </li>
          ))}
        </ol>
      </div>
      <div className={`${FOOTER} ${LOW_FOOTER}`}>
        {isFailed ? (
          <button type="button" className={`flex-1 ${PHONE_PRIMARY_BUTTON}`} onClick={() => setAttempt(attempt + 1)}>
            {t('common.retry')}
          </button>
        ) : (
          <button type="button" className={`flex-1 ${PHONE_PRIMARY_BUTTON}`} disabled={!code} onClick={onSave}>
            {t('donate.phone.saveCode')}
          </button>
        )}
        <div className="mt-1 flex justify-center gap-2 *:flex-1 low:mt-0 low:gap-0">{others}</div>
      </div>
    </>
  )
}
