import type { Article, Results } from '../article'
import { findPart } from '../parts'
import Tooltip from '@/components/Tooltip'
import { TOOL_BUTTON } from '@/components/ui/styles'
import { blurUnlessTabbed } from '@/utils/hotkeys'
import { Listbox, Transition } from '@headlessui/react'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import IconCheck from '~icons/tabler/check'
import IconChevronDown from '~icons/tabler/chevron-down'

const CHIP = `${TOOL_BUTTON} text-gray-800 dark:text-gray-100`

/** The name of the article, which leads to the list, as the name of a dictionary does. */
export function ArticleNameButton({ article, onLeave }: { article: Article; onLeave: () => void }) {
  const { t, i18n } = useTranslation()
  const { library, text } = article
  const name = library ? (i18n.language === 'en' ? library.title : library.titleZh) : text?.name
  return (
    <Tooltip content={t('hotkeys.tooltip', { text: t('article.others'), key: 'Esc' })} placement="bottom" className="min-w-0">
      <button
        type="button"
        className={`${CHIP} min-w-0`}
        onClick={(e) => {
          e.currentTarget.blur()
          onLeave()
        }}
      >
        <span className="max-w-[9rem] truncate lg:max-w-[16rem]">{name}</span>
        <IconChevronDown className="hidden h-3.5 w-3.5 shrink-0 text-gray-400 md:block" />
      </button>
    </Tooltip>
  )
}

type PartButtonProps = {
  article: Article
  results: Results
  /** The sentence on show. */
  index: number
  onChange: (index: number) => void
}

export function PartButton({ article, results, index, onChange }: PartButtonProps) {
  const { t } = useTranslation()
  const { starts, lines } = article
  return (
    <Tooltip content={t('article.switchPart')} placement="bottom" className="shrink-0">
      <Listbox value={findPart(starts, index)} onChange={(part: number) => onChange(starts[part])}>
        {/* A focused button would take the next Space or Enter from the practice. */}
        <Listbox.Button onFocus={(e: React.FocusEvent<HTMLButtonElement>) => blurUnlessTabbed(e.target)} className={CHIP}>
          <span>{t('article.part', { number: findPart(starts, index) + 1 })}</span>
          <IconChevronDown className="hidden h-3.5 w-3.5 text-gray-400 md:block" />
        </Listbox.Button>
        <Transition as={Fragment} leave="transition ease-in duration-100" leaveFrom="opacity-100" leaveTo="opacity-0">
          <Listbox.Options className="listbox-options z-30 !max-h-[60vh] w-80">
            {starts.map((start, part) => (
              <Listbox.Option key={start} value={part}>
                {({ selected }) => (
                  <div className="flex items-center gap-2">
                    {selected && (
                      <span className="listbox-options-icon">
                        <IconCheck />
                      </span>
                    )}
                    <span className="shrink-0">{t('article.part', { number: part + 1 })}</span>
                    {lines.slice(start, starts[part + 1]).every(({ id }) => results.has(id)) && (
                      <span
                        role="img"
                        aria-label={t('sentence.typed')}
                        title={t('sentence.typed')}
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-green-600 dark:bg-green-400"
                      />
                    )}
                    <span lang="en" translate="no" className="ml-auto truncate pl-2 text-[13px] text-gray-500 dark:text-gray-300">
                      {lines[start].text}
                    </span>
                  </div>
                )}
              </Listbox.Option>
            ))}
          </Listbox.Options>
        </Transition>
      </Listbox>
    </Tooltip>
  )
}
