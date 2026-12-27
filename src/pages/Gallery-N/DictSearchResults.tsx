import DictionaryCard, { getOwnDescription } from './DictionaryCard'
import type { DictPractice } from './hooks/useDictPractices'
import { findKnownNames } from './searchDictionaries'
import { SECONDARY_BUTTON } from '@/components/ui/styles'
import { getDictionaryName, getTagName } from '@/i18n/dictionary'
import type { Dictionary } from '@/typings'
import type { KeyboardEvent } from 'react'
import { forwardRef } from 'react'
import { useTranslation } from 'react-i18next'

/** Tags that do not name an exam, a publisher or a programming language. */
const VAGUE_TAGS = ['其他', '通用', '基础', '基础词汇', '课外词汇']

type DictSearchResultsProps = {
  query: string
  results: Dictionary[]
  /** Enter in the search box opens the first result, so mark it. */
  isFirstMarked: boolean
  practices: Map<string, DictPractice>
  currentDictId: string
  onOpen: (dictId: string) => void
  onSearch: (query: string) => void
  onMoveToInput: () => void
}

const DictSearchResults = forwardRef<HTMLDivElement, DictSearchResultsProps>(function DictSearchResults(
  { query, results, isFirstMarked, practices, currentDictId, onOpen, onSearch, onMoveToInput },
  ref,
) {
  const { t } = useTranslation()

  // The gallery shows a dictionary under its language and tag. A result has to say them itself.
  const describe = (dictionary: Dictionary): string => {
    const { languageCategory, tags } = dictionary
    const description = getOwnDescription(dictionary)
    const isTagShown = languageCategory === 'en' || languageCategory === 'code'
    const tag = isTagShown ? tags.find((item) => !VAGUE_TAGS.includes(item)) : undefined
    const label = tag ? getTagName(tag) : languageCategory === 'en' ? '' : t(`language.${languageCategory}`)
    const isKnown = `${getDictionaryName(dictionary)} ${description}`.toLowerCase().includes(label.toLowerCase())
    return [isKnown ? '' : label, description].filter(Boolean).join(' · ')
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
    const cards = Array.from(event.currentTarget.children) as HTMLElement[]
    const current = cards.indexOf(event.target as HTMLElement)
    if (current < 0) return
    const nextRow = cards.findIndex((card) => card.offsetTop > cards[0].offsetTop)
    const columns = nextRow < 0 ? cards.length : nextRow
    const steps: Record<string, number | undefined> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }
    const step = steps[event.key]
    if (!step) return
    event.preventDefault()

    if (event.key === 'ArrowUp' && current < columns) {
      onMoveToInput()
      return
    }
    const isLastRow = Math.floor(current / columns) === Math.floor((cards.length - 1) / columns)
    // The last row may be shorter than the one above it.
    const next = event.key === 'ArrowDown' && !isLastRow ? Math.min(current + columns, cards.length - 1) : current + step
    cards[next]?.focus({ preventScroll: true })
    cards[next]?.scrollIntoView({ block: 'nearest' })
  }

  if (results.length === 0) {
    const knownNames = findKnownNames(query)
    const names = knownNames.length > 0 ? knownNames : t('gallery.search.examples').split('|')
    return (
      <div className="flex flex-col items-center gap-2 px-4 pt-20 pb-16 text-center">
        <p role="status" className="max-w-full text-lg font-medium wrap-break-word text-gray-700 dark:text-gray-200">
          {t('gallery.search.noResults', { query: query.trim() })}
        </p>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t(knownNames.length > 0 ? 'gallery.search.tryKnownName' : 'gallery.search.tryExample')}
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {names.map((name) => (
            <button key={name} type="button" className={SECONDARY_BUTTON} onClick={() => onSearch(name)}>
              {name}
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="pt-1 pb-6">
      <div className="flex items-center justify-between gap-4 text-[13px] text-gray-500 dark:text-gray-400">
        <p role="status">{t('gallery.search.count', { count: results.length })}</p>
        <p className="hidden sm:block">{t('gallery.search.keys')}</p>
      </div>
      {/* The arrow keys move between the cards, which are buttons themselves. */}
      <div ref={ref} onKeyDown={onKeyDown} className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-3 phone:grid-cols-1 phone:gap-2">
        {results.map((dictionary, position) => (
          <DictionaryCard
            key={dictionary.id}
            dictionary={dictionary}
            description={describe(dictionary)}
            practice={practices.get(dictionary.id)}
            isCurrent={dictionary.id === currentDictId}
            onOpen={onOpen}
            isMarked={isFirstMarked && position === 0}
          />
        ))}
      </div>
    </div>
  )
})

export default DictSearchResults
