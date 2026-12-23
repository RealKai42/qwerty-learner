import DictionaryGroup from './CategoryDicts'
import DictRequest from './DictRequest'
import DictSearchInput from './DictSearchInput'
import DictSearchResults from './DictSearchResults'
import { LanguageTabSwitcher } from './LanguageTabSwitcher'
import { hasSearchText, searchDictionaries } from './searchDictionaries'
import PageFrame from '@/components/PageFrame'
import { dictionaries } from '@/resources/dictionary'
import { currentDictInfoAtom } from '@/store'
import type { Dictionary, LanguageCategoryType } from '@/typings'
import groupBy, { groupByDictTags } from '@/utils/groupBy'
import { isControlFocused, isDialogOpen } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import type { Updater } from 'use-immer'
import { useImmer } from 'use-immer'

export type GalleryState = {
  currentLanguageTab: LanguageCategoryType
}

const initialGalleryState: GalleryState = {
  currentLanguageTab: 'en',
}

export const GalleryContext = createContext<{
  state: GalleryState
  setState: Updater<GalleryState>
} | null>(null)

export default function GalleryPage() {
  const { t } = useTranslation()
  const [galleryState, setGalleryState] = useImmer<GalleryState>(initialGalleryState)
  const navigate = useNavigate()
  const currentDictInfo = useAtomValue(currentDictInfoAtom)

  const { groupedByCategoryAndTag } = useMemo(() => {
    const currentLanguageCategoryDicts = dictionaries.filter((dict) => dict.languageCategory === galleryState.currentLanguageTab)
    const groupedByCategory = Object.entries(groupBy(currentLanguageCategoryDicts, (dict) => dict.category))
    const groupedByCategoryAndTag = groupedByCategory.map(
      ([category, dicts]) => [category, groupByDictTags(dicts)] as [string, Record<string, Dictionary[]>],
    )

    return {
      groupedByCategoryAndTag,
    }
  }, [galleryState.currentLanguageTab])

  const onBack = useCallback(() => {
    navigate('/')
  }, [navigate])

  const [searchText, setSearchText] = useState('')
  const [query, setQuery] = useState('')
  const [isInputFocused, setIsInputFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const resultsRef = useRef<HTMLDivElement>(null)
  const isSearching = hasSearchText(query)
  const results = useMemo(() => searchDictionaries(query), [query])

  const search = useCallback((text: string) => {
    setSearchText(text)
    setQuery(text)
    inputRef.current?.focus()
  }, [])

  const getFirstResult = () => resultsRef.current?.firstElementChild as HTMLElement | null | undefined

  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0)
  }, [query])

  // Typing and deleting anywhere on the page goes to the search box.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isTyping = event.keyCode === 229 || event.key === 'Backspace' || (event.key.length === 1 && event.key !== ' ')
      if (!isTyping || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented || isDialogOpen()) return
      inputRef.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useHotkeys('enter,esc', (event) => {
    // Esc closes an open dictionary first, and Enter presses the focused control.
    if (event.defaultPrevented || isDialogOpen() || (event.key === 'Enter' && isControlFocused())) return
    event.preventDefault()
    if (event.key === 'Escape' && searchText) search('')
    else if (event.key === 'Enter' && isSearching) {
      const first = getFirstResult()
      first ? first.click() : inputRef.current?.focus()
    } else onBack()
  })

  useEffect(() => {
    if (currentDictInfo) {
      setGalleryState((state) => {
        state.currentLanguageTab = currentDictInfo.languageCategory
      })
    }
  }, [currentDictInfo, setGalleryState])

  return (
    <GalleryContext.Provider value={{ state: galleryState, setState: setGalleryState }}>
      <PageFrame title={t('gallery.title')} actions={<DictRequest />} onClose={onBack}>
        <DictSearchInput
          ref={inputRef}
          value={searchText}
          onChange={setSearchText}
          onSearch={setQuery}
          onClear={() => search('')}
          onFocusChange={setIsInputFocused}
          onOpenFirst={() => getFirstResult()?.click()}
          onMoveToResults={() => getFirstResult()?.focus()}
          onClose={onBack}
        />
        {/* The search covers every language. */}
        {!isSearching && <LanguageTabSwitcher />}
        <div ref={scrollRef} className="customized-scrollbar -mx-3 mt-4 flex-1 overflow-y-auto px-3">
          {isSearching && (
            <DictSearchResults
              ref={resultsRef}
              query={query}
              results={results}
              isFirstMarked={isInputFocused}
              onSearch={search}
              onMoveToInput={() => inputRef.current?.focus()}
            />
          )}
          {/* Hidden, not removed, so that the chosen categories stay. */}
          <div className={isSearching ? 'hidden' : ''}>
            <div className="flex flex-col gap-10 pt-1">
              {groupedByCategoryAndTag.map(([category, groupeByTag]) => (
                <DictionaryGroup key={category} groupedDictsByTag={groupeByTag} />
              ))}
            </div>
            <p className="pb-6 pt-24 text-xs leading-relaxed text-gray-500 dark:text-gray-400">{t('gallery.disclaimer')}</p>
          </div>
        </div>
      </PageFrame>
    </GalleryContext.Provider>
  )
}
