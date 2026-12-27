import { TOAST_BUTTON, Toast } from '@/components/ui/toast'
import { useTranslation } from 'react-i18next'

type UndoToastProps = {
  text: string
  /** In place of "Undo". */
  action?: string
  /** Without it, there is only the message. */
  onUndo?: () => void
}

/** A short message about a change, with a button that takes it back. */
export default function UndoToast({ text, action, onUndo }: UndoToastProps) {
  const { t } = useTranslation()
  return (
    <Toast className={onUndo ? undefined : 'pr-4'}>
      <span className="truncate phone:text-left phone:leading-snug phone:text-balance phone:whitespace-normal">{text}</span>
      {onUndo && (
        <button
          type="button"
          onClick={onUndo}
          className={`${TOAST_BUTTON} px-2.5 font-medium text-tip-brand phone:-my-2 phone:h-11 phone:px-3`}
        >
          {action ?? t('wordBook.undo')}
        </button>
      )}
    </Toast>
  )
}
