import type { LanguageType } from '@/typings'
import { useTranslation } from 'react-i18next'

type LanguageTabsProps = {
  languages: LanguageType[]
  value: LanguageType
  onChange: (language: LanguageType) => void
}

/** Chooses the language of a word list. A list in one language needs no choice. */
export default function LanguageTabs({ languages, value, onChange }: LanguageTabsProps) {
  const { t } = useTranslation()
  if (languages.length < 2) return null

  return (
    <div
      role="group"
      aria-label={t('wordBook.language')}
      className="mt-4 flex w-fit gap-0.5 rounded-lg bg-gray-100 p-0.5 dark:bg-gray-800 phone:mt-1"
    >
      {languages.map((item) => (
        <button
          key={item}
          type="button"
          aria-pressed={item === value}
          onClick={() => onChange(item)}
          className={`rounded-md px-3 py-1 text-sm transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400 phone:h-11 phone:text-[15px] ${
            item === value
              ? 'bg-white font-medium text-gray-900 shadow-xs dark:bg-gray-600 dark:text-white'
              : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
          }`}
        >
          {t(`wordBook.languages.${item}`)}
        </button>
      ))}
    </div>
  )
}
