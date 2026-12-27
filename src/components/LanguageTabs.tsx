import { Segmented } from '@/components/ui/segmented'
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
    <Segmented
      label={t('wordBook.language')}
      options={languages.map((item) => ({ value: item, name: t(`wordBook.languages.${item}`) }))}
      value={value}
      onChange={onChange}
      className="mt-4 w-fit max-w-full flex-wrap phone:mt-0 phone:mb-0"
    />
  )
}
