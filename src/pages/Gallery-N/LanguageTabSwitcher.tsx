import { GalleryContext } from '.'
import codeFlag from '@/assets/flags/code.png'
import deFlag from '@/assets/flags/de.png'
import enFlag from '@/assets/flags/en.png'
import idFlag from '@/assets/flags/id.png'
import jpFlag from '@/assets/flags/ja.png'
import kkFlag from '@/assets/flags/kk.png'
import type { LanguageCategoryType } from '@/typings'
import { RadioGroup } from '@headlessui/react'
import { useCallback, useContext } from 'react'
import { useTranslation } from 'react-i18next'

export type LanguageTabOption = {
  id: LanguageCategoryType
  flag: string
}

const options: LanguageTabOption[] = [
  { id: 'en', flag: enFlag },
  { id: 'ja', flag: jpFlag },
  { id: 'de', flag: deFlag },
  { id: 'kk', flag: kkFlag },
  { id: 'id', flag: idFlag },
  { id: 'code', flag: codeFlag },
]

export function LanguageTabSwitcher() {
  const { t } = useTranslation()
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
  const { state, setState } = useContext(GalleryContext)!

  const onChangeTab = useCallback(
    (tab: string) => {
      setState((draft) => {
        draft.currentLanguageTab = tab as LanguageCategoryType
      })
    },
    [setState],
  )

  return (
    <RadioGroup
      value={state.currentLanguageTab}
      onChange={onChangeTab}
      aria-label={t('wordBook.language')}
      className="mt-5 flex w-full shrink-0 gap-6 border-b border-gray-200 dark:border-gray-700"
    >
      {options.map((option) => (
        <RadioGroup.Option
          key={option.id}
          value={option.id}
          className={({ checked }) =>
            `-mb-px flex cursor-pointer items-center gap-2 border-b-2 pb-2.5 pt-1 text-[15px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
              checked
                ? 'border-indigo-600 font-medium text-gray-900 dark:border-indigo-400 dark:text-gray-100'
                : 'border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
            }`
          }
        >
          <img src={option.flag} alt="" className="h-5 w-5" />
          {t(`language.${option.id}`)}
        </RadioGroup.Option>
      ))}
    </RadioGroup>
  )
}
