import DictionaryCard from './DictionaryCard'
import DictionarySetRow from './DictionarySetRow'
import LanguageSwitch, { OWN } from './LanguageSwitch'
import MyDictionaries from './MyDictionaries'
import StartHere from './StartHere'
import type { DictPractice } from './hooks/useDictPractices'
import type { ArrangedShelf, ShelfPosition } from './shelves'
import { MY_TAB, arrangedTabs, getLanguagePosition, getShelfPosition, isListed, languageShelves } from './shelves'
import { toPill } from '@/components/phone/styles'
import { useIndicator } from '@/components/ui/indicator'
import { CHIP, FOCUS_RING } from '@/components/ui/styles'
import { useIsPhone } from '@/hooks/useIsPhone'
import { getShelfText } from '@/i18n/dictionary'
import type { DictionaryTab, StartingPoint } from '@/resources/dictionaryShelves'
import { RadioGroup } from 'radix-ui'
import type { ComponentType, RefObject, SVGProps } from 'react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconBackpack from '~icons/tabler/backpack'
import IconCode from '~icons/tabler/code'
import IconMessage from '~icons/tabler/message-circle'
import IconPlane from '~icons/tabler/plane-departure'
import IconSchool from '~icons/tabler/school'

const ICONS: Record<NonNullable<DictionaryTab['icon']>, ComponentType<SVGProps<SVGSVGElement>>> = {
  school: IconBackpack,
  college: IconSchool,
  abroad: IconPlane,
  daily: IconMessage,
  code: IconCode,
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
function useChoiceInView(ref: RefObject<HTMLElement>, choice: unknown) {
  useEffect(() => {
    const row = ref.current
    const checked = row?.querySelector('[aria-checked=true]')
    if (!row || !checked) return
    const rowRect = row.getBoundingClientRect()
    const { left, width } = checked.getBoundingClientRect()
    row.scrollLeft += left - rowRect.left - (rowRect.width - width) / 2
  }, [ref, choice])
}

const TAB = `group relative flex shrink-0 items-center gap-1.5 pt-1 pb-3 text-[15px] whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-inset data-[state=checked]:font-medium data-[state=checked]:text-foreground phone:py-3 ${FOCUS_RING}`
const TAB_ICON = 'hidden h-[18px] w-[18px] transition-colors group-data-[state=checked]:text-brand lg:block'

export default function ShelfBrowser({ position, onChangePosition, ...listProps }: ShelfBrowserProps) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const isMine = position.tab === MY_TAB
  const [tabsRef, line] = useIndicator<HTMLDivElement>(position.tab)
  const shelvesRef = useRef<HTMLDivElement>(null)
  useChoiceInView(tabsRef, position.tab)
  useChoiceInView(shelvesRef, position)
  // Those who come back to a language find it as they left it.
  const leftRef = useRef(new Map<string, ShelfPosition>())
  const language = isMine ? undefined : arrangedTabs[position.tab].language
  useEffect(() => {
    if (language) leftRef.current.set(language, position)
  }, [language, position])
  const onChangeLanguage = (language: string) => {
    const current = getShelfPosition(listProps.currentDictId)
    const isOfCurrent = current.tab !== MY_TAB && arrangedTabs[current.tab].language === language
    onChangePosition(leftRef.current.get(language) ?? (isOfCurrent ? current : undefined) ?? getLanguagePosition(language) ?? position)
  }
  // Only a change of the language moves, and not the page when it opens.
  const [shown, setShown] = useState({ language, isNew: false })
  if (shown.language !== language) setShown({ language, isNew: true })
  const tabs = languageShelves.find(({ id }) => id === language)?.tabs ?? []
  // The dictionaries of the user have a tab of their own, after the ones of the site.
  const { shelves, isOnePage, startWith } = isMine ? { shelves: [], isOnePage: false, startWith: undefined } : arrangedTabs[position.tab]
  // Whoever has practiced one of these dictionaries has found the way.
  const hasBegun = Array.from(listProps.practices.keys()).some((id) => {
    const { tab, shelf } = getShelfPosition(id)
    return tab === position.tab && (isOnePage || shelf === position.shelf)
  })

  return (
    <>
      <LanguageSwitch
        value={language ?? OWN}
        onChange={(value) => (value === OWN ? onChangePosition({ tab: MY_TAB, shelf: 0 }) : onChangeLanguage(value))}
      />
      {tabs.length > 1 && (
        <RadioGroup.Root
          ref={tabsRef}
          value={`${position.tab}`}
          onValueChange={(tab) => onChangePosition({ tab: Number(tab), shelf: 0 })}
          aria-label={t('gallery.tabs')}
          className="relative flex scrollbar-none gap-5 overflow-x-auto border-b border-border lg:gap-6 phone:-mx-column phone:overscroll-x-contain phone:px-column"
        >
          {tabs.map((index) => {
            const { name, icon } = arrangedTabs[index]
            const Icon = icon && ICONS[icon]
            return (
              <RadioGroup.Item key={name} value={`${index}`} className={TAB}>
                {Icon && <Icon className={TAB_ICON} aria-hidden />}
                {getShelfText(name)}
              </RadioGroup.Item>
            )
          })}
          <span
            aria-hidden
            style={{ ...line, top: undefined, height: undefined }}
            className="absolute bottom-0 h-0.5 rounded-full bg-primary motion-reduce:transition-none!"
          />
        </RadioGroup.Root>
      )}

      {shelves.length > 1 && !isOnePage && (
        <RadioGroup.Root
          ref={shelvesRef}
          value={`${position.shelf}`}
          onValueChange={(shelf) => onChangePosition({ ...position, shelf: Number(shelf) })}
          aria-label={t('gallery.shelves')}
          className="-mx-2.5 mt-4 flex scrollbar-none flex-wrap gap-1 phone:-mx-column phone:mt-2 phone:flex-nowrap phone:overflow-x-auto phone:overscroll-x-contain phone:px-[calc(var(--column)-0.25rem)]"
        >
          {shelves.map(({ name }, index) => (
            <RadioGroup.Item
              key={name}
              value={`${index}`}
              className={isPhone ? `flex h-11 shrink-0 items-center rounded-full whitespace-nowrap ${FOCUS_RING}` : CHIP}
            >
              {isPhone ? <span className={toPill(index === position.shelf)}>{getShelfText(name)}</span> : getShelfText(name)}
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      )}

      <div key={language ?? OWN} className={`pt-4 ${shown.isNew ? 'shelves-in' : ''}`}>
        {startWith && !hasBegun && <StartHere points={startWith} onOpen={listProps.onOpen} />}
        {isMine ? (
          <MyDictionaries {...listProps} />
        ) : isOnePage ? (
          <div className="flex flex-col gap-5 [&_section>div>.grid:first-child]:pt-2">
            {shelves.map((shelf) => (
              <section key={shelf.name}>
                <h2 className="mb-1 text-[17px] leading-6 font-semibold text-foreground">{getShelfText(shelf.name)}</h2>
                <ShelfContent shelf={shelf} {...listProps} />
              </section>
            ))}
          </div>
        ) : (
          <ShelfContent key={`${position.tab}-${position.shelf}`} shelf={shelves[position.shelf]} isNew={!hasBegun} {...listProps} />
        )}
      </div>
    </>
  )
}

/** With `isNew`, the cards say which dictionary to begin with. */
function ShelfContent(props: ShelfListProps & { shelf: ArrangedShelf; isNew?: boolean }) {
  const { shelf, isNew, practices, currentDictId, onOpen } = props
  const { hint, startWith, blocks } = shelf
  const isStillNew = ({ id, sameExam }: StartingPoint) => (sameExam ? ![id, ...sameExam].some((id) => practices.has(id)) : isNew)
  return (
    <>
      {hint && <p className="mb-1.5 text-[13px] text-muted-foreground">{getShelfText(hint)}</p>}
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
              className="grid grid-cols-2 gap-3 py-3 first:pt-0 lg:grid-cols-3 phone:grid-cols-1 phone:gap-2"
            >
              {block.dictionaries
                .filter(({ id }) => isListed(id, practices, currentDictId))
                .map((dictionary) => (
                  <DictionaryCard
                    key={dictionary.id}
                    dictionary={dictionary}
                    practice={practices.get(dictionary.id)}
                    isCurrent={dictionary.id === currentDictId}
                    startNote={startWith?.find((point) => point.id === dictionary.id && isStillNew(point))?.note}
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
