import DictDialog from './DictDialog'
import DictRequest from './DictRequest'
import DictSearchInput from './DictSearchInput'
import DictSearchResults from './DictSearchResults'
import { ArticleWordsLink, ImportLink } from './MyDictionaries'
import RecentDictionaries from './RecentDictionaries'
import ShelfBrowser from './ShelfBrowser'
import type { DictPractice } from './hooks/useDictPractices'
import { useDictPractices } from './hooks/useDictPractices'
import { useIsForSentences } from './hooks/useOpenChapter'
import { hasSearchText, prepareSearch, searchDictionaries } from './searchDictionaries'
import type { ShelfPosition } from './shelves'
import { MY_TAB, getLanguagePosition, getShelfPosition, isListed } from './shelves'
import PageFrame from '@/components/PageFrame'
import { buttonVariants } from '@/components/ui/button'
import { Disclosure } from '@/components/ui/disclosure'
import { CHIP } from '@/components/ui/styles'
import type { PageLocationState } from '@/hooks/useBackToPractice'
import { useBackToPractice, useNextPageState } from '@/hooks/useBackToPractice'
import { useIsPhone } from '@/hooks/useIsPhone'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import { currentDictInfoAtom } from '@/store'
import { currentPlaceAtom } from '@/store/dictPlaceAtom'
import { sentenceDictIdAtom } from '@/store/sentenceAtom'
import { getChangelogUrl } from '@/utils/changelog'
import { goBack } from '@/utils/goBack'
import { isControlFocused, isDialogOpen } from '@/utils/hotkeys'
import { isIntroductionBehind } from '@/utils/introduction'
import { useAtomValue } from 'jotai'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import IconUser from '~icons/tabler/user'

export type GalleryLocationState = PageLocationState & {
  openedDictId?: string
  /** The gallery opens at the shelf of this dictionary instead of the current one. */
  shelfOf?: string
  /** The language to open the gallery at, such as `de`. */
  language?: string
  /** What to search for at first. */
  searchText?: string
  /** Opened by an address, so there may be no gallery behind an open dictionary. */
  isFromLink?: boolean
}

/** The introduction is outside of the app, so its links have the search and the dictionary in the address. */
function readLink(address: string): GalleryLocationState {
  const params = new URLSearchParams(address)
  return {
    openedDictId: params.get('dict') ?? undefined,
    language: params.get('language') ?? undefined,
    searchText: params.get('search') ?? undefined,
    isFromLink: true,
  }
}

const NO_PRACTICES = new Map<string, DictPractice>()

export default function GalleryPage() {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const currentPlace = useAtomValue(currentPlaceAtom)
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const isForSentences = useIsForSentences()
  const sentenceDictId = useAtomValue(sentenceDictIdAtom)
  const currentDictId = isForSentences ? sentenceDictId : (currentPlace?.dictId ?? currentDictInfo.id)
  const practices = useDictPractices()
  // The current dictionary is read from the storage after the first render.
  const [chosenPosition, setChosenPosition] = useState<ShelfPosition>()
  const { pathname, search: address, state: ownState } = useLocation()
  const state = (ownState as GalleryLocationState | null) ?? readLink(address)
  const { openedDictId, shelfOf, language, searchText: firstText = '' } = state
  const position = chosenPosition ?? getLanguagePosition(language) ?? getShelfPosition(shelfOf ?? currentDictId)

  const onBack = useBackToPractice()

  const [searchText, setSearchText] = useState(firstText)
  const [query, setQuery] = useState(firstText)
  const [isInputFocused, setIsInputFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const resultsRef = useRef<HTMLDivElement>(null)
  const isSearching = hasSearchText(query)
  const results = useMemo(
    () => searchDictionaries(query).filter(({ id }) => isListed(id, practices ?? NO_PRACTICES, currentDictId)),
    [query, practices, currentDictId],
  )

  const isReady = practices !== undefined
  useEffect(() => {
    if (!isReady) return
    // Safari has no idle callback.
    if (!window.requestIdleCallback) {
      const timer = window.setTimeout(prepareSearch, 200)
      return () => window.clearTimeout(timer)
    }
    const handle = window.requestIdleCallback(prepareSearch, { timeout: 1000 })
    return () => window.cancelIdleCallback(handle)
  }, [isReady])

  const search = useCallback((text: string) => {
    setSearchText(text)
    setQuery(text)
    inputRef.current?.focus()
  }, [])

  const getFirstResult = () => resultsRef.current?.firstElementChild as HTMLElement | null | undefined
  const openFirstResult = () => {
    const first = getFirstResult()
    first?.focus()
    first?.click()
  }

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

  useLeaveOnEscape(() => (searchText ? search('') : onBack()))
  useHotkeys('enter', (event) => {
    // Enter presses the focused control.
    if (event.defaultPrevented || isDialogOpen() || isControlFocused() || !isSearching) return
    event.preventDefault()
    if (getFirstResult()) openFirstResult()
    else inputRef.current?.focus()
  })

  // An open dictionary has its own place in the history, so that the back button of the browser only closes it.
  const navigate = useNavigate()
  const nextPageState = useNextPageState()
  const showDictionary = (dictId: string | undefined) => {
    if (!dictId && state.isFromLink && !isIntroductionBehind())
      navigate(pathname, { replace: true, state: { language, searchText: firstText } })
    else if (!dictId) goBack(navigate, 1)
    // Another volume takes the place of the one on show.
    else navigate(pathname, { replace: true, state: { ...state, openedDictId: dictId } })
  }
  const openerRef = useRef<Element | null>(null)
  const openDictionary = (dictId: string) => {
    openerRef.current = document.activeElement
    navigate(pathname, { state: { ...nextPageState, openedDictId: dictId, shelfOf, language } })
  }

  return (
    <PageFrame
      title={t('gallery.title')}
      tabTitle={t('gallery.tabTitle')}
      sideAction={
        isPhone && (
          <button
            type="button"
            aria-pressed={position.tab === MY_TAB}
            onClick={() => {
              setSearchText('')
              setQuery('')
              inputRef.current?.blur()
              setChosenPosition({ tab: MY_TAB, shelf: 0 })
            }}
            className={`${CHIP} flex h-11 items-center gap-1.5 phone:text-[15px]`}
          >
            <IconUser className="h-[18px] w-[18px]" aria-hidden />
            {t('gallery.myTab')}
          </button>
        )
      }
      actions={
        isPhone ? undefined : (
          <>
            <ArticleWordsLink className={buttonVariants({ variant: 'ghost' })} />
            <ImportLink className={buttonVariants({ variant: 'ghost' })} />
            <DictRequest />
          </>
        )
      }
      onClose={onBack}
    >
      <DictSearchInput
        ref={inputRef}
        value={searchText}
        onChange={setSearchText}
        onSearch={setQuery}
        onClear={() => search('')}
        onFocusChange={setIsInputFocused}
        onOpenFirst={openFirstResult}
        onMoveToResults={() => getFirstResult()?.focus()}
        onClose={onBack}
        isAsked={!!firstText && !openedDictId}
      />
      <div
        ref={scrollRef}
        className="customized-scrollbar -mx-3 mt-4 flex-1 overflow-y-auto scroll-fade px-3 pt-1 pb-6 phone:-mx-column phone:mt-3 phone:overscroll-contain phone:px-column"
      >
        {isSearching && (
          <DictSearchResults
            ref={resultsRef}
            query={query}
            results={results}
            isFirstMarked={isInputFocused}
            practices={practices ?? NO_PRACTICES}
            currentDictId={currentDictId}
            onOpen={openDictionary}
            onSearch={search}
            onMoveToInput={() => inputRef.current?.focus()}
          />
        )}
        {/* The records are read in a moment. Drawn without them, the page would jump. */}
        {!isSearching && practices && (
          <>
            <RecentDictionaries practices={practices} currentDictId={currentDictId} onOpen={openDictionary} />
            <ShelfBrowser
              position={position}
              onChangePosition={setChosenPosition}
              practices={practices}
              currentDictId={currentDictId}
              onOpen={openDictionary}
            />
            {isPhone && (
              <div className="-ml-4 pt-6">
                <DictRequest />
              </div>
            )}
            <a
              href={getChangelogUrl(NEW_DICTIONARIES.place)}
              className="mt-14 inline-block rounded-sm text-xs leading-relaxed text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground phone:mt-2 phone:py-2.5"
            >
              {t('gallery.newDictionaries', { count: NEW_DICTIONARIES.count })}
            </a>
            <Disclosure className="mt-2 mb-6 text-xs leading-relaxed text-muted-foreground phone:mt-0" title={t('gallery.disclaimerTitle')}>
              <p className="pt-2">{t('gallery.disclaimer')}</p>
            </Disclosure>
          </>
        )}
      </div>
      <DictDialog dictId={openedDictId} openerRef={openerRef} onChange={showDictionary} />
    </PageFrame>
  )
}
