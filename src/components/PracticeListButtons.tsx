import { PHONE_BUTTON, PHONE_PRIMARY_BUTTON } from '@/components/phone/styles'
import { buttonVariants } from '@/components/ui/button'
import { useIsPhone } from '@/hooks/useIsPhone'
import { useListPractice } from '@/hooks/useListPractice'
import type { PracticeListId } from '@/store/wordBookAtom'
import { useTranslation } from 'react-i18next'

type PracticeListButtonsProps = {
  listId: PracticeListId
  isPreparing?: boolean
  disabled?: boolean
  onStart: () => void
}

/** Starts the practice of a list. A practice that is not finished goes on, unless the user wants to start over. */
export default function PracticeListButtons({ listId, isPreparing = false, disabled = false, onStart }: PracticeListButtonsProps) {
  const { t } = useTranslation()
  const { isUnfinished, goOn } = useListPractice()
  const canGoOn = isUnfinished(listId)
  const isPhone = useIsPhone()
  const main = isPhone ? PHONE_PRIMARY_BUTTON : buttonVariants()
  const other = isPhone ? PHONE_BUTTON : buttonVariants({ variant: 'outline' })

  return (
    <>
      <button type="button" className={canGoOn ? other : main} disabled={disabled || isPreparing} onClick={onStart}>
        {t(isPreparing ? 'errorBook.preparing' : canGoOn ? 'start.restart' : 'wordBook.practice')}
      </button>
      {canGoOn && (
        <button type="button" className={main} onClick={goOn}>
          {t('wordBook.goOn')}
        </button>
      )}
    </>
  )
}
