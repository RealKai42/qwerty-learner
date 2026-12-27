import { useTranslation } from 'react-i18next'

/** While another window has the keyboard, nothing can be typed here. */
export default function AwayButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation()
  return (
    <button
      type="button"
      className="absolute bottom-3 left-1/2 z-10 h-9 -translate-x-1/2 rounded-full bg-gray-900 px-4 text-sm whitespace-nowrap text-white shadow-lg dark:bg-gray-100 dark:text-gray-900"
      onClick={(e) => {
        e.currentTarget.blur()
        onClick()
      }}
    >
      {t('sentence.focus')}
    </button>
  )
}
