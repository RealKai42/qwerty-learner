import { Button } from '@/components/ui/button'
import { TEXT_LINK } from '@/components/ui/styles'
import { useIsPhone } from '@/hooks/useIsPhone'
import { autoReviewConfigAtom, canAutoReviewAtom, isAutoReviewAtom } from '@/store/autoReviewAtom'
import { recordAutoReviewSwitch } from '@/utils/mixpanel'
import { useAtomValue, useSetAtom } from 'jotai'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconAutoReview from '~icons/tabler/history'

/** Whether these results tell a user from before the auto review about it. They do so once. */
export function useIsAutoReviewTipOn(): boolean {
  const { isTipDue } = useAtomValue(autoReviewConfigAtom)
  const canAutoReview = useAtomValue(canAutoReviewAtom)
  const [isOn] = useState(isTipDue && canAutoReview)
  const setConfig = useSetAtom(autoReviewConfigAtom)
  useEffect(() => {
    if (isOn) setConfig((old) => ({ ...old, isTipDue: false }))
  }, [isOn, setConfig])
  return isOn
}

/** One quiet line below the results. */
export default function AutoReviewTip({ className = 'mt-6 justify-center' }: { className?: string }) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const setIsAutoReview = useSetAtom(isAutoReviewAtom)
  const isAutoReview = useAtomValue(isAutoReviewAtom)
  const [isClosed, setIsClosed] = useState(false)
  if (isClosed) return null

  return (
    <div
      role="status"
      data-backup-line
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground ${className}`}
    >
      <IconAutoReview className="h-[18px] w-[18px] shrink-0" />
      <span>{t(isAutoReview ? (isPhone ? 'autoReview.turnedOnPhone' : 'autoReview.turnedOn') : 'autoReview.tip')}</span>
      {!isAutoReview && (
        <>
          <Button
            type="button"
            variant="outline"
            onClick={(event) => {
              // Enter still goes to the next chapter.
              event.currentTarget.blur()
              recordAutoReviewSwitch(true, 'results')
              setIsAutoReview(true)
            }}
          >
            {t('autoReview.turnOn')}
          </Button>
          <button type="button" className={TEXT_LINK} onClick={() => setIsClosed(true)}>
            {t('autoReview.noThanks')}
          </button>
        </>
      )}
    </div>
  )
}
