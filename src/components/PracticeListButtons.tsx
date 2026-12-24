import { OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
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

  return (
    <>
      <button type="button" className={canGoOn ? OUTLINE_BUTTON : PRIMARY_BUTTON} disabled={disabled || isPreparing} onClick={onStart}>
        {t(isPreparing ? 'errorBook.preparing' : canGoOn ? 'start.restart' : 'wordBook.practice')}
      </button>
      {canGoOn && (
        <button type="button" className={PRIMARY_BUTTON} onClick={goOn}>
          {t('wordBook.goOn')}
        </button>
      )}
    </>
  )
}
