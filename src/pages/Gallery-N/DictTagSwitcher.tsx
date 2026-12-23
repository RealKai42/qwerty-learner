import { getTagName } from '@/i18n/dictionary'
import { RadioGroup } from '@headlessui/react'
import { useTranslation } from 'react-i18next'

type Props = {
  tagList: string[]
  currentTag: string
  onChangeCurrentTag: (tag: string) => void
}

export default function DictTagSwitcher({ tagList, currentTag, onChangeCurrentTag }: Props) {
  const { t } = useTranslation()
  return (
    <RadioGroup
      value={currentTag}
      onChange={onChangeCurrentTag}
      aria-label={t('gallery.category')}
      className="-mx-2.5 flex flex-wrap gap-1"
    >
      {tagList.map((option) => (
        <RadioGroup.Option
          key={option}
          value={option}
          className={({ checked }) =>
            `cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
              checked
                ? 'bg-indigo-50 font-medium text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200'
                : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
            }`
          }
        >
          {getTagName(option)}
        </RadioGroup.Option>
      ))}
    </RadioGroup>
  )
}
