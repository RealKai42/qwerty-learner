import SaveFailed from '../../Sentence/components/SaveFailed'
import { loadArticle, preloadArticle } from '../article'
import type { ArticleLocationState } from '../articleState'
import { articleNoticeAtom } from '../articleState'
import { createPastedArticle } from '../pasteArticle'
import { EMPTY_DRAFT, readPasteDraft, savePasteDraft } from '../pasteDraft'
import { saveOwnText } from '../study/editText'
import { chooseWordsOf, deleteOwn, restartOwn } from '../study/list'
import { openPastedText } from '../study/paste'
import { createStudy } from '../study/study'
import type { ArticleItem, ArticleListData } from '../useArticleList'
import { getActiveStudy, hasPlace, isDone, useArticleList, useArticleListData } from '../useArticleList'
import { useArticleSaving } from '../useArticleSaving'
import { useChapterTextItems } from '../useChapterTextItems'
import { useIsPasteAsked, usePaste } from '../usePaste'
import ArticleMenu from './ArticleMenu'
import ArticleSearchInput from './ArticleSearchInput'
import LibrarySources from './LibrarySources'
import Notice from './Notice'
import type { PasteResult, PasteSession } from './PasteDialog'
import PasteDialog, { createEditSession, createPasteSession } from './PasteDialog'
import PasteEntry from './PasteEntry'
import PageContent from '@/components/PageContent'
import PageFrame from '@/components/PageFrame'
import { PageLoading } from '@/components/PageShell'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { CHIP, FOCUS_RING, SURFACE } from '@/components/ui/styles'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import { useScrollMemory } from '@/hooks/usePageMemory'
import { getArticleUrl } from '@/utils/articleUrl'
import { isControlChosenByKeyboard, isControlFocused, isDialogOpen } from '@/utils/hotkeys'
import { useSetAtom } from 'jotai'
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react'
import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

const LEVELS = [1, 2, 3] as const
const HEADING = 'text-[15px] font-semibold text-foreground'
const ROW = `-ml-2 flex min-w-0 flex-1 items-center gap-4 rounded-lg px-2 py-3 text-left focus-visible:ring-inset ${SURFACE} ${FOCUS_RING}`

/** An article can be in two lists, with a row in each. */
type RowList = 'pick' | 'other'
const getRowId = (id: string, list: RowList) => `${list}/${id}`

/** The row that the user opened, and how far down the window it was. It is there again on the way back. */
let leftFrom: { rowId: string; top: number } | undefined

export default function ArticleList() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  useDocumentTitle(t('article.tabTitle'))
  const { hasFailed, retry } = useArticleSaving()
  const data = useArticleListData()

  return (
    <PageContent className="flex min-h-0 w-full flex-1 flex-col items-center" isReady={!!data}>
      {hasFailed && <SaveFailed text={t('article.saveFailed')} onRetry={retry} />}
      {data ? (
        <List data={data} onOpen={(id, state) => navigate(getArticleUrl(id), { state: { isFromList: true, ...state } })} />
      ) : (
        <PageLoading />
      )}
    </PageContent>
  )
}

type ListProps = {
  data: ArticleListData
  onOpen: (id: string, state?: ArticleLocationState) => void
}

function List({ data, onOpen }: ListProps) {
  const navigate = useNavigate()
  // The words are the practice that every other page goes back to.
  const leave = () => navigate('/')
  useLeaveOnEscape(leave)
  const { t, i18n } = useTranslation()
  const isEnglish = i18n.language === 'en'
  const setNotice = useSetAtom(articleNoticeAtom)
  const list = useArticleList(data)
  const chapterTexts = useChapterTextItems(data)
  const isLibraryForeign = chapterTexts && !chapterTexts.isEnglish
  const { query, setQuery, isSearching, kinds, kind, setKind, last, shownOwn, pickedItems, shown, getPlace } = list
  const [draft, setDraft] = useState(readPasteDraft)
  const isPasteAsked = useIsPasteAsked()
  const [session, setSession] = useState<PasteSession | undefined>(isPasteAsked ? { draft: draft ?? EMPTY_DRAFT } : undefined)
  const [message, setMessage] = useState<{ key: number; text: string; action?: { name: string; onClick: () => void } }>()
  const listRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLDivElement>(null)
  const scrollRef = useScrollMemory<HTMLDivElement>('articles')
  const [shownBefore] = useState(() => leftFrom)

  const open = (id: string, state?: ArticleLocationState) => {
    setNotice({ id, notice: { kind: 'resumed' } })
    onOpen(id, state)
  }
  const goOn = () => {
    if (last) open(last.id)
  }

  const start = ({ name, lines, isCode }: PasteResult, sameId?: string) => {
    setSession(undefined)
    savePasteDraft(undefined)
    leftFrom = undefined
    const id = sameId ?? createPastedArticle(name, lines, isCode ? undefined : createStudy())
    setNotice(sameId === undefined ? undefined : { id, notice: { kind: 'pastedBefore' } })
    onOpen(id)
  }
  const saveEdit = async ({ name, lines }: PasteResult) => {
    const article = session?.article
    setSession(undefined)
    if (article) await saveOwnText(article, name, lines)
  }
  const openText = async (text: string) => {
    const opened = await openPastedText(text)
    if (!opened) return false
    setSession(undefined)
    leftFrom = undefined
    setNotice(opened.isOld ? { id: opened.id, notice: { kind: 'pastedBefore' } } : undefined)
    onOpen(opened.id, { way: opened.way })
    return true
  }
  usePaste(async (text) => {
    if (!(await openText(text))) setSession(createPasteSession(text))
  })

  // A new article above, or one less, must not move the row that the user has opened.
  useLayoutEffect(() => {
    const row = leftFrom && listRef.current?.querySelector(`[data-row-id="${CSS.escape(leftFrom.rowId)}"]`)
    const page = listRef.current?.closest('[data-scroll]')
    const top = leftFrom?.top
    leftFrom = undefined
    if (!row || !page || top === undefined) return
    const moveBack = () => (page.scrollTop += row.getBoundingClientRect().top - top)
    moveBack()
    // Once more after `useScrollMemory`, which sets its own place again in the next frame.
    const frame = requestAnimationFrame(moveBack)
    return () => cancelAnimationFrame(frame)
  }, [])

  // Only when nothing has the focus. The box and the rows take the key themselves.
  useHotkeys(
    'enter',
    (event) => {
      if (event.repeat || isControlFocused()) return
      event.preventDefault()
      goOn()
    },
    { ignoreEventWhen: isDialogOpen },
    [goOn],
  )

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing || event.defaultPrevented) return
    const target = event.target as HTMLElement
    if (target.matches('input:not([role="searchbox"]), [role="menu"], [role="menu"] *')) return
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    // The search is at the top, where it does not move. Its results are the rows below the button for a text, and the
    // arrows lead from one to the other.
    const search = searchRef.current?.querySelector<HTMLElement>('[role="searchbox"]')
    const rows = Array.from(listRef.current?.querySelectorAll<HTMLElement>('[data-row]') ?? [])
    const isDown = event.key === 'ArrowDown'
    const at = rows.indexOf(target)
    // Whoever has just chosen a kind goes to its articles, and not to the first row of the page.
    const isAtKind = at === -1 && (kind !== kinds[0] || !!target.closest('[role="group"]'))
    const firstOfKind = isAtKind && isDown ? rows.find((row) => row.closest('[data-library]')) : undefined
    const next =
      target === search
        ? isDown
          ? rows[isSearching ? 1 : 0]
          : undefined
        : !isDown && (at === 0 || (isSearching && at === 1))
          ? search
          : (firstOfKind ??
            // From anywhere else, the first article is next.
            rows[Math.max(0, at) + (isDown ? 1 : -1)])
    event.preventDefault()
    next?.focus()
    if (next === rows[0]) listRef.current?.closest('[data-scroll]')?.scrollTo({ top: 0 })
  }
  const onKeyDownRef = useRef(onKeyDown)
  onKeyDownRef.current = onKeyDown

  /** The button leaves, and the first of the new rows gets the focus, so that the keys go on from there. */
  const showAll = (show: () => void) => (event: MouseEvent<HTMLElement>) => {
    const section = event.currentTarget.closest('section')
    const count = section?.querySelectorAll('[data-row]').length ?? 0
    flushSync(show)
    section?.querySelectorAll<HTMLElement>('[data-row]')[count]?.focus()
  }

  const renderMenu = (item: ArticleItem) => {
    const { id, name, text, progress } = item
    const study = getActiveStudy(progress)
    return (
      text && (
        <ArticleMenu
          name={name}
          isStudy={!!study}
          hasWords={!!study?.words.length}
          onWords={async () => open(id, { way: await chooseWordsOf(item) })}
          onRestart={async () => {
            await restartOwn(item)
            open(id)
          }}
          onEdit={async () => {
            const article = await loadArticle(id)
            if (!article) return
            // It can say that the changes are not saved.
            setMessage(undefined)
            setSession(createEditSession(article))
          }}
          onDelete={async () => {
            const undo = await deleteOwn(item)
            setMessage({ key: Date.now(), text: t('article.deleted', { name }), action: { name: t('wordBook.undo'), onClick: undo } })
          }}
        />
      )
    )
  }

  const renderName = (item: ArticleItem): ReactNode => (
    <span className="min-w-0 flex-1">
      <span translate={item.text ? 'no' : undefined} className="block truncate text-[15px] leading-6 font-medium text-foreground">
        {item.name}
      </span>
      <span className="block truncate text-[13px] leading-5 text-muted-foreground">
        {item.text
          ? `${t('common.wordCount', { total: item.text.wordCount.toLocaleString() })}${t('common.comma')}${getPlace(item)}`
          : item.detail}
      </span>
    </span>
  )

  const renderRow = (item: ArticleItem, list: RowList = 'other') => {
    const { id, library, text } = item
    const rowId = getRowId(id, list)
    const isPlaceShown = hasPlace(item.progress)
    return (
      <li
        key={id}
        data-row-id={rowId}
        className={`flex items-center border-b border-border ${
          shownBefore?.rowId === rowId ? 'animate-[rowBack_1.4s_ease-out] motion-reduce:animate-none' : ''
        }`}
      >
        <button
          type="button"
          data-row
          // Without the menu, the text ends where the line under it does.
          className={`${ROW} ${text ? '' : '-mr-2'}`}
          onClick={(e) => {
            leftFrom = { rowId, top: e.currentTarget.getBoundingClientRect().top }
            open(id)
          }}
          onPointerEnter={() => preloadArticle(id)}
          onFocus={() => preloadArticle(id)}
        >
          {renderName(item)}
          {(library || (item.isChapterText && isPlaceShown)) && (
            <span
              data-testid="place"
              className={`shrink-0 text-[13px] whitespace-nowrap tabular-nums ${isPlaceShown ? 'text-brand' : 'text-muted-foreground'}`}
            >
              {isPlaceShown
                ? `${isDone(item) ? '✓ ' : ''}${getPlace(item)}`
                : library &&
                  `${t(`article.levels.${library.level}`)}${t('common.comma')}${t('common.wordCount', { total: library.wordCount.toLocaleString() })}`}
            </span>
          )}
        </button>
        {renderMenu(item)}
      </li>
    )
  }

  return (
    <PageFrame
      title={t('sentence.switch.articles')}
      tabTitle={t('article.tabTitle')}
      onClose={leave}
      actions={
        // Outside the part that scrolls, so that it is always there. Its keys lead to the list below.
        <div ref={searchRef} onKeyDown={onKeyDown}>
          <ArticleSearchInput
            query={query}
            onSearch={(query) => {
              setQuery(query)
              // The best results are at the top.
              listRef.current?.closest('[data-scroll]')?.scrollTo({ top: 0 })
            }}
            onOpenFirst={() => {
              if (shown[0]) open(shown[0].id)
            }}
          />
        </div>
      }
    >
      {message && (
        <Notice
          key={message.key}
          text={message.text}
          actions={message.action && [message.action]}
          onHide={() => setMessage((old) => (old === message ? undefined : old))}
        />
      )}
      {/* The arrow keys also work before anything has the focus. */}
      <div
        ref={scrollRef}
        data-scroll
        tabIndex={-1}
        className="-mx-2 mt-1 min-h-0 flex-1 overflow-y-auto scroll-fade px-2 outline-hidden"
        onKeyDown={onKeyDown}
      >
        <div ref={listRef} className="w-full pb-10">
          <p className="mb-5 text-[15px] text-muted-foreground">{t(isLibraryForeign ? 'article.introOther' : 'article.intro')}</p>
          <PasteEntry
            draft={draft}
            onOpen={() => setSession({ draft: draft ?? EMPTY_DRAFT })}
            onDiscard={() => {
              savePasteDraft(undefined)
              setDraft(undefined)
              if (draft)
                setMessage({
                  key: Date.now(),
                  text: t('article.paste.discarded'),
                  action: {
                    name: t('wordBook.undo'),
                    onClick: () => {
                      savePasteDraft(draft)
                      setDraft(draft)
                    },
                  },
                })
            }}
          />

          {last && !isSearching && (
            <section aria-label={t('article.goOn')} className="mt-7">
              <h2 className={`mb-2.5 ${HEADING}`}>{t('article.goOn')}</h2>
              <div
                className={`relative flex items-center gap-2 rounded-lg border border-input transition-colors hover:border-input-hover hover:bg-accent has-[[data-row]:active]:bg-accent-press ${
                  last.text ? 'pr-2' : 'pr-4'
                }`}
              >
                {/* The whole card is the button, but for what is on top of it. */}
                <button
                  type="button"
                  data-row
                  className="flex min-w-0 flex-1 items-center py-3.5 pr-2 pl-4 text-left after:absolute after:-inset-px after:rounded-lg focus:outline-hidden focus-visible:after:ring-2 focus-visible:after:ring-ring"
                  onClick={goOn}
                  onPointerEnter={() => preloadArticle(last.id)}
                  onFocus={() => preloadArticle(last.id)}
                >
                  {renderName(
                    last.library
                      ? { ...last, detail: `${isEnglish ? last.library.author : last.library.title}${t('common.comma')}${getPlace(last)}` }
                      : last,
                  )}
                </button>
                {/* The same as the row, for those who look for a button. */}
                <Button type="button" tabIndex={-1} className="relative gap-2" onClick={goOn}>
                  {t(getActiveStudy(last.progress) ? 'study.list.goOn' : 'article.goOn')}
                  <Kbd isOnColor>Enter</Kbd>
                </Button>
                {last.text && <div className="relative">{renderMenu(last)}</div>}
              </div>
            </section>
          )}

          {chapterTexts && !isSearching && chapterTexts.shown.length > 0 && (
            <section aria-label={chapterTexts.title} className="mt-7">
              <h2 className={`mb-1 ${HEADING}`}>{chapterTexts.title}</h2>
              <ul>{chapterTexts.shown.map((item) => renderRow(item))}</ul>
              {chapterTexts.total > chapterTexts.shown.length && (
                <button
                  type="button"
                  className="mt-1 -ml-2 rounded-sm px-2 py-2 text-sm text-brand hover:underline focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={showAll(chapterTexts.showAll)}
                >
                  {t('article.showAll', { total: chapterTexts.total })}
                </button>
              )}
            </section>
          )}

          {shownOwn.length > 0 && !isSearching && (
            <section aria-label={t('article.own')} className="mt-7">
              <h2 className={`mb-1 ${HEADING}`}>{t('article.own')}</h2>
              <ul>{shownOwn.map((item) => renderRow(item))}</ul>
              {list.ownCount > shownOwn.length && (
                <button
                  type="button"
                  className="mt-1 -ml-2 rounded-sm px-2 py-2 text-sm text-brand hover:underline focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={showAll(list.showAllOwn)}
                >
                  {t('article.showAll', { total: list.ownCount })}
                </button>
              )}
            </section>
          )}

          {!isSearching && pickedItems.length > 0 && (
            <section aria-label={t('article.picks')} className="mt-7">
              <h2 className={`mb-1 ${HEADING}`}>{t('article.picks')}</h2>
              <ul>{pickedItems.map((item) => renderRow(item, 'pick'))}</ul>
            </section>
          )}

          <section aria-label={t('article.library')} data-library className="mt-8">
            <div className="mb-1 flex flex-wrap items-center gap-x-4 gap-y-1">
              <h2 className={HEADING}>
                {t(isSearching ? 'article.search.results' : isLibraryForeign ? 'article.libraryEnglish' : 'article.library')}
              </h2>
              {isSearching ? (
                <p role="status" className="py-1 text-[13px] text-muted-foreground">
                  {shown.length > 0
                    ? t('article.search.found', { total: shown.length })
                    : t('article.search.none', { query: query.trim() })}
                </p>
              ) : (
                <div role="group" aria-label={t('article.kind')} className="flex flex-wrap gap-1">
                  {kinds.map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={value === kind}
                      className={CHIP}
                      onClick={(e) => {
                        // Enter goes on with the last article, and the arrows go to the rows, unless the user came with Tab.
                        if (!isControlChosenByKeyboard())
                          e.currentTarget.closest<HTMLElement>('[data-scroll]')?.focus({ preventScroll: true })
                        setKind(value)
                      }}
                    >
                      {t(`article.kinds.${value}`)}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {isSearching && shown.length === 0 && <p className="text-[13px] text-muted-foreground">{t('article.search.noneHint')}</p>}
            {isSearching || kind !== 'all' ? (
              <ul>{shown.map((item) => renderRow(item))}</ul>
            ) : (
              // The whole library is long. The headings say where in it the user is.
              LEVELS.map((level) => {
                const items = shown.filter(({ library }) => library?.level === level)
                return (
                  <div key={level} className="mt-5 first-of-type:mt-3">
                    <h3 className="pb-1 text-[13px] text-muted-foreground">
                      {t('article.levelCount', { level: t(`article.levels.${level}`), total: items.length })}
                    </h3>
                    <ul>{items.map((item) => renderRow(item))}</ul>
                  </div>
                )
              })
            )}
            <LibrarySources />
          </section>
        </div>
      </div>
      <PasteDialog
        session={session}
        onClose={(isChanged) => {
          const article = session?.article
          setSession(undefined)
          setDraft(readPasteDraft())
          if (isChanged && article)
            setMessage({
              key: Date.now(),
              text: t('article.notice.unsavedEdit'),
              action: { name: t('article.notice.editAgain'), onClick: () => setSession(createEditSession(article)) },
            })
        }}
        onPasted={openText}
        onDone={session?.article ? saveEdit : start}
      />
    </PageFrame>
  )
}
