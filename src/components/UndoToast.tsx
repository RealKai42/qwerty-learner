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
    <div
      className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-lg bg-gray-800 py-2 pl-4 ${
        onUndo ? 'pr-2' : 'pr-4'
      } text-sm text-white shadow-lg animate-in fade-in duration-150 dark:bg-gray-700`}
    >
      <span className="truncate phone:whitespace-normal phone:text-left phone:leading-snug phone:[text-wrap:balance]">{text}</span>
      {onUndo && (
        <button
          type="button"
          onClick={onUndo}
          className="shrink-0 rounded-md px-2 py-1 font-medium text-indigo-300 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 phone:-my-2 phone:h-11 phone:px-3"
        >
          {action ?? t('wordBook.undo')}
        </button>
      )}
    </div>
  )
}
