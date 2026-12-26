import DictionaryCard from './DictionaryCard'
import DictionarySetRow from './DictionarySetRow'
import MyDictionaries from './MyDictionaries'
import type { DictPractice } from './hooks/useDictPractices'
import type { ArrangedShelf, ShelfPosition } from './shelves'
import { MY_TAB, arrangedTabs, isListed } from './shelves'
import { getShelfText } from '@/i18n/dictionary'
import type { DictionaryTab } from '@/resources/dictionaryShelves'
import { RadioGroup } from '@headlessui/react'
import type { ComponentType, SVGProps } from 'react'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import IconBackpack from '~icons/tabler/backpack'
import IconCode from '~icons/tabler/code'
import IconHiragana from '~icons/tabler/language-hiragana'
import IconMessage from '~icons/tabler/message-circle'
import IconPlane from '~icons/tabler/plane-departure'
import IconSchool from '~icons/tabler/school'
import IconUser from '~icons/tabler/user'
import IconWorld from '~icons/tabler/world'

const ICONS: Record<DictionaryTab['icon'], ComponentType<SVGProps<SVGSVGElement>>> = {
  school: IconBackpack,
  college: IconSchool,
  abroad: IconPlane,
  daily: IconMessage,
  code: IconCode,
  ja: IconHiragana,
  other: IconWorld,
}

type ShelfListProps = {
  practices: Map<string, DictPractice>
  currentDictId: string
  onOpen: (dictId: string) => void
}

type ShelfBrowserProps = ShelfListProps & {
  position: ShelfPosition
  onChangePosition: (position: ShelfPosition) => void
}

/** On a narrow screen, the choice can be beyond the edge of its row. */
function useChoiceInView(choice: unknown) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = ref.current
    const checked = row?.querySelector('[aria-checked=true]')
    if (!row || !checked) return
    const rowRect = row.getBoundingClientRect()
    const { left, width } = checked.getBoundingClientRect()
    row.scrollLeft += left - rowRect.left - (rowRect.width - width) / 2
  }, [choice])
  return ref
}

export default function ShelfBrowser({ position, onChangePosition, ...listProps }: ShelfBrowserProps) {
  const { t } = useTranslation()
  const isMine = position.tab === MY_TAB
  const tabsRef = useChoiceInView(position.tab)
  const shelvesRef = useChoiceInView(position)
  // The dictionaries of the user have a tab of their own, after the ones of the site.
  const { shelves, isOnePage } = isMine ? { shelves: [], isOnePage: false } : arrangedTabs[position.tab]

  return (
    <>
      <RadioGroup
        ref={tabsRef}
        value={position.tab}
        onChange={(tab: number) => onChangePosition({ tab, shelf: 0 })}
        aria-label={t('gallery.tabs')}
        className="flex w-full gap-5 overflow-x-auto border-b border-gray-200 [scrollbar-width:none] dark:border-gray-700 lg:gap-6"
      >
        {arrangedTabs.map(({ name, icon }, index) => {
          const Icon = ICONS[icon]
          return (
            <RadioGroup.Option
              key={name}
              value={index}
              className={({ checked }) =>
                `flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap border-b-2 pb-2.5 pt-1 text-[15px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400 phone:py-3 ${
                  checked
                    ? 'border-indigo-600 font-medium text-gray-900 dark:border-indigo-400 dark:text-gray-100'
                    : 'border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
                }`
              }
            >
              {({ checked }) => (
                <>
                  <Icon
                    className={`hidden h-[18px] w-[18px] lg:block ${checked ? 'text-indigo-600 dark:text-indigo-400' : ''}`}
                    aria-hidden
                  />
                  {getShelfText(name)}
                </>
              )}
            </RadioGroup.Option>
          )
        })}
        <RadioGroup.Option
          value={MY_TAB}
          className={({ checked }) =>
            `flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap border-b-2 pb-2.5 pt-1 text-[15px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400 phone:py-3 ${
              checked
                ? 'border-indigo-600 font-medium text-gray-900 dark:border-indigo-400 dark:text-gray-100'
                : 'border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
            }`
          }
        >
          {({ checked }) => (
            <>
              <IconUser
                className={`hidden h-[18px] w-[18px] lg:block ${checked ? 'text-indigo-600 dark:text-indigo-400' : ''}`}
                aria-hidden
              />
              {t('gallery.myTab')}
            </>
          )}
        </RadioGroup.Option>
      </RadioGroup>

      {shelves.length > 1 && !isOnePage && (
        <RadioGroup
          ref={shelvesRef}
          value={position.shelf}
          onChange={(shelf: number) => onChangePosition({ ...position, shelf })}
          aria-label={t('gallery.shelves')}
          className="-mx-2.5 mt-4 flex flex-wrap gap-1 [scrollbar-width:none] phone:mt-2 phone:flex-nowrap phone:overflow-x-auto"
        >
          {shelves.map(({ name }, index) => (
            <RadioGroup.Option
              key={name}
              value={index}
              className={({ checked }) =>
                `cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 phone:py-3 ${
                  checked
                    ? 'bg-indigo-50 font-medium text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200'
                    : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
                }`
              }
            >
              {getShelfText(name)}
            </RadioGroup.Option>
          ))}
        </RadioGroup>
      )}

      <div className="pt-4">
        {isMine ? (
          <MyDictionaries {...listProps} />
        ) : isOnePage ? (
          <div className="flex flex-col gap-6">
            {shelves.map((shelf) => (
              <section key={shelf.name}>
                <h2 className="mb-2.5 text-[15px] font-medium text-gray-900 dark:text-gray-100">{getShelfText(shelf.name)}</h2>
                <ShelfContent shelf={shelf} {...listProps} />
              </section>
            ))}
          </div>
        ) : (
          <ShelfContent key={`${position.tab}-${position.shelf}`} shelf={shelves[position.shelf]} {...listProps} />
        )}
      </div>
    </>
  )
}

function ShelfContent({ shelf: { hint, blocks }, practices, currentDictId, onOpen }: ShelfListProps & { shelf: ArrangedShelf }) {
  return (
    <>
      {hint && <p className="mb-1.5 text-[13px] text-gray-500 dark:text-gray-400">{getShelfText(hint)}</p>}
      <div>
        {blocks.map((block) =>
          'set' in block ? (
            <DictionarySetRow
              key={`${block.set.name}-${block.set.volumes[0][0]}`}
              set={block.set}
              practices={practices}
              currentDictId={currentDictId}
              onOpen={onOpen}
            />
          ) : (
            <div
              key={block.dictionaries[0].id}
              className="grid grid-cols-2 gap-3 py-3 first:pt-0 phone:grid-cols-1 phone:gap-2 lg:grid-cols-3"
            >
              {block.dictionaries
                .filter(({ id }) => isListed(id, practices, currentDictId))
                .map((dictionary) => (
                  <DictionaryCard
                    key={dictionary.id}
                    dictionary={dictionary}
                    practice={practices.get(dictionary.id)}
                    isCurrent={dictionary.id === currentDictId}
                    onOpen={onOpen}
                  />
                ))}
            </div>
          ),
        )}
      </div>
    </>
  )
}
