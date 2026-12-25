import { useTranslation } from 'react-i18next'

type SaveFailedProps = {
  text: string
  onRetry: () => void
}

/** Stays above the page until everything is saved. */
export default function SaveFailed({ text, onRetry }: SaveFailedProps) {
  const { t } = useTranslation()
  return (
    <div
      role="alert"
      className="flex w-full items-center justify-center gap-4 bg-amber-50 px-6 py-2 text-sm text-amber-900 dark:bg-amber-900 dark:text-amber-50"
    >
      <span>{text}</span>
      <button
        type="button"
        className="shrink-0 font-medium underline"
        onClick={(e) => {
          // Focus here would take the next Space from the sentence.
          e.currentTarget.blur()
          onRetry()
        }}
      >
        {t('sentence.saveAgain')}
      </button>
    </div>
  )
}
