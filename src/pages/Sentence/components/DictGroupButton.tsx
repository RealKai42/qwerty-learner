import type { SentenceBook } from '../useSentences'
import Tooltip from '@/components/Tooltip'
import { TOOL_BUTTON } from '@/components/ui/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { getDictionaryNameParts } from '@/i18n/dictionary'
import type { Dictionary } from '@/typings'
import { getChapterName } from '@/utils'
import { blurUnlessTabbed } from '@/utils/hotkeys'
import { Listbox, Transition } from '@headlessui/react'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router-dom'
import IconCheck from '~icons/tabler/check'
import IconChevronDown from '~icons/tabler/chevron-down'

const CHIP = `${TOOL_BUTTON} text-gray-800 dark:text-gray-100`

type DictGroupButtonProps = {
  dictionary: Dictionary
  book: SentenceBook | undefined
  /** `undefined` until it is known, or after the last group. */
  group: number | undefined
  seen: ReadonlySet<string>
  onChange: (group: number) => void
}

/** The dictionary and the group of the sentences, as the words have a dictionary and a chapter. */
export default function DictGroupButton({ dictionary, book, group, seen, onChange }: DictGroupButtonProps) {
  const { t } = useTranslation()
  const nextPageState = useNextPageState()
  const { set, volume, note } = getDictionaryNameParts(dictionary)

  return (
    <div className="flex min-w-0 items-center">
      <Tooltip content={t('header.switchDictionary')} placement="bottom" className="min-w-0">
        <NavLink className={CHIP} to="/gallery" state={nextPageState}>
          <span className="flex min-w-0 max-w-[9rem] whitespace-pre lg:max-w-[16rem]">
            <span className="min-w-0 truncate">{set}</span>
            {volume && <span className="shrink-0">{volume}</span>}
            {note && <span className="hidden min-w-0 shrink-[99] truncate md:block">{note}</span>}
          </span>
          <IconChevronDown className="hidden h-3.5 w-3.5 shrink-0 text-gray-400 md:block" />
        </NavLink>
      </Tooltip>
      {book && group !== undefined && (
        <Tooltip content={t('sentence.switchGroup')} placement="bottom" className="shrink-0">
          <Listbox value={group} onChange={onChange}>
            {/* A focused button would take the next Space or Enter from the practice. */}
            <Listbox.Button onFocus={(e: React.FocusEvent<HTMLButtonElement>) => blurUnlessTabbed(e.target)} className={CHIP}>
              <span>{t('sentence.group', { number: group + 1 })}</span>
              <IconChevronDown className="hidden h-3.5 w-3.5 text-gray-400 md:block" />
            </Listbox.Button>
            <Transition as={Fragment} leave="transition ease-in duration-100" leaveFrom="opacity-100" leaveTo="opacity-0">
              <Listbox.Options className={`listbox-options z-30 !max-h-[60vh] ${dictionary.sections ? 'w-72' : 'w-52'}`}>
                {book.groups.map((words, index) => {
                  const chapter = book.sentences.get(words[0])?.chapter ?? 0
                  return (
                    <Listbox.Option key={words[0]} value={index}>
                      {({ selected }) => (
                        <div className="flex items-center gap-2">
                          {selected && (
                            <span className="listbox-options-icon">
                              <IconCheck />
                            </span>
                          )}
                          <span className="shrink-0">{t('sentence.group', { number: index + 1 })}</span>
                          {words.every((word) => seen.has(word)) && (
                            <span
                              role="img"
                              aria-label={t('sentence.typed')}
                              title={t('sentence.typed')}
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-green-600 dark:bg-green-400"
                            />
                          )}
                          <span className="ml-auto truncate pl-2 text-[13px] text-gray-500 dark:text-gray-300">
                            {getChapterName(dictionary, chapter)}
                          </span>
                        </div>
                      )}
                    </Listbox.Option>
                  )
                })}
              </Listbox.Options>
            </Transition>
          </Listbox>
        </Tooltip>
      )}
    </div>
  )
}
