import SaveFailed from '../../Sentence/components/SaveFailed'
import { isStarted, isTypedToTheEnd, loadArticle, preloadArticle, saveEditedArticle, startOver } from '../article'
import type { ArticleLocationState } from '../articleState'
import { articleKinds, articleNoticeAtom, getArticleUrl, readKind, saveKind } from '../articleState'
import { createPastedArticle } from '../pasteArticle'
import { EMPTY_DRAFT, readPasteDraft, savePasteDraft } from '../pasteDraft'
import type { ArticlePick } from '../pickArticles'
import { readArticlePicks } from '../readArticlePicks'
import { finishTypedArticle } from '../rounds'
import { isNameFound, searchLibrary } from '../searchArticles'
import { useArticleSaving } from '../useArticleSaving'
import { usePaste } from '../usePaste'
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
import { PRIMARY_BUTTON } from '@/components/ui/styles'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import { usePageMemory, useScrollMemory } from '@/hooks/usePageMemory'
import type { LibraryArticle } from '@/resources/articles'
import { libraryArticles } from '@/resources/articles'
import type { IArticleProgress, IArticleText } from '@/utils/db/articles'
import { deletePastedArticle, readAllProgress, readArticleTexts, saveProgress } from '@/utils/db/articles'
import { isControlChosenByKeyboard, isControlFocused, isDialogOpen } from '@/utils/hotkeys'
import { useLiveQuery } from 'dexie-react-hooks'
import { useSetAtom } from 'jotai'
import type { KeyboardEvent, ReactNode } from 'react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

/** How many articles of the user are on show before a click on "all". */
const MAX_OWN = 3

/** How many of the practiced words a recommended article shows. */
const MAX_PICK_WORDS = 5

const LEVELS = [1, 2, 3] as const
const HEADING = 'text-[15px] font-semibold text-gray-900 dark:text-gray-100'
const ROW =
  '-ml-2 flex min-w-0 flex-1 items-center gap-4 rounded-lg px-2 py-3 text-left transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400 dark:hover:bg-gray-800'

/** An article can be in two lists, with a row in each. */
type RowList = 'pick' | 'other'
const getRowId = (id: string, list: RowList) => `${list}/${id}`

/** The row that the user opened, and how far down the window it was. It is there again on the way back. */
let leftFrom: { rowId: string; top: number } | undefined

export default function ArticleList() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  useDocumentTitle(t('sentence.switch.articles'))
  const { version, hasFailed, retry } = useArticleSaving()
  // Another tab can change them too.
  const data = useLiveQuery(async () => {
    const [texts, progress] = await Promise.all([readArticleTexts(), readAllProgress()])
    return { texts, progress: new Map(progress.map((item) => [item.id, item])) }
  }, [version])

  // Chosen once for each visit, so that the rows stay where they are.
  const [picks, setPicks] = useState<ArticlePick[]>()
  const progress = data?.progress
  const isPickingRef = useRef(false)
  useEffect(() => {
    if (!progress || isPickingRef.current) return
    isPickingRef.current = true
    readArticlePicks((id) => hasPlace(progress.get(id))).then(setPicks)
  }, [progress])

  // The page was closed after the last letter, but before the results.
  const unfinished = data && Array.from(data.progress.values()).filter(isTypedToTheEnd)
  const unfinishedKey = unfinished?.map(({ round }) => round).join()
  const unfinishedRef = useRef(unfinished)
  unfinishedRef.current = unfinished
  useEffect(() => {
    unfinishedRef.current?.forEach(finishTypedArticle)
  }, [unfinishedKey])

  return (
    <PageContent className="flex min-h-0 w-full flex-1 flex-col items-center" isReady={!!data && !!picks}>
      {hasFailed && <SaveFailed text={t('article.saveFailed')} onRetry={retry} />}
      {data && picks ? (
        <List
          texts={data.texts}
          progress={data.progress}
          picks={picks}
          isEnglish={i18n.language === 'en'}
          onOpen={(id, state) => navigate(getArticleUrl(id), { state: { isFromList: true, ...state } })}
        />
      ) : (
        <PageLoading />
      )}
    </PageContent>
  )
}

type ListProps = {
  texts: IArticleText[]
  progress: ReadonlyMap<string, IArticleProgress>
  picks: ArticlePick[]
  isEnglish: boolean
  onOpen: (id: string, state?: ArticleLocationState) => void
}

type Item = { id: string; name: string; detail?: string; library?: LibraryArticle; text?: IArticleText; progress?: IArticleProgress }

/** An article that was only opened has a place too, at its start. */
const hasPlace = (progress?: IArticleProgress) => !!progress && (isStarted(progress) || progress.finishCount > 0)
const isDone = ({ progress }: Item) => !!progress && progress.finishCount > 0 && !isStarted(progress)
const isInProgress = ({ progress, text }: Item) => (progress ? isStarted(progress) || (!!text && progress.finishCount === 0) : !!text)
const getTime = ({ progress, text }: Item) => progress?.usedAt ?? text?.createdAt ?? 0

function List({ texts, progress, picks, isEnglish, onOpen }: ListProps) {
  const navigate = useNavigate()
  // The words are the practice that every other page goes back to.
  const leave = () => navigate('/')
  useLeaveOnEscape(leave)
  const { t } = useTranslation()
  const setNotice = useSetAtom(articleNoticeAtom)
  const [kind, setKind] = useState(readKind)
  const [isAllShown, setIsAllShown] = usePageMemory('articles/all', false)
  // It is still there after a look at one of the results.
  const [query, setQuery] = usePageMemory('articles/query', '')
  const isSearching = query.trim() !== ''
  const [session, setSession] = useState<PasteSession>()
  const [draft, setDraft] = useState(readPasteDraft)
  const [message, setMessage] = useState<{ key: number; text: string; action?: { name: string; onClick: () => void } }>()
  const listRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLDivElement>(null)
  const scrollRef = useScrollMemory<HTMLDivElement>('articles')
  const [shownBefore] = useState(() => leftFrom)

  const ownItems: Item[] = texts.map((text) => ({ id: text.id, name: text.name, text, progress: progress.get(text.id) }))
  const libraryItems: Item[] = libraryArticles.map((library) => ({
    id: library.id,
    name: isEnglish ? library.title : library.titleZh,
    // A search for an author shows the name that was found.
    detail: isEnglish ? library.author : isSearching ? `${library.authorZh ?? library.author} · ${library.about}` : library.about,
    library,
    progress: progress.get(library.id),
  }))
  const last = [...ownItems, ...libraryItems].filter(isInProgress).sort((a, b) => getTime(b) - getTime(a))[0] as Item | undefined
  const own = ownItems.filter((item) => item !== last).sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || getTime(b) - getTime(a))
  // The search looks through all articles: those of every kind, and the one to go on with.
  const shownOwn = isAllShown ? own : own.slice(0, MAX_OWN)
  const libraryById = new Map(libraryItems.map((item) => [item.id, item]))
  // The pasted ones first: the user gave them their names.
  const found = isSearching
    ? [
        ...ownItems.filter(({ name }) => isNameFound(name, query)).sort((a, b) => getTime(b) - getTime(a)),
        ...searchLibrary(query).flatMap(({ id }) => libraryById.get(id) ?? []),
      ]
    : []
  const shownLibrary = isSearching ? found : libraryItems.filter(({ library }) => kind === 'all' || library?.kind === kind)

  const pickedItems = picks.flatMap(({ id, words }): Item[] => {
    const item = libraryById.get(id)
    if (!item || hasPlace(item.progress)) return []
    const shownWords = words.slice(0, MAX_PICK_WORDS).join(t('article.separator'))
    return [{ ...item, detail: t('article.practicedWords', { total: words.length, words: shownWords }) }]
  })

  const getPlace = ({ progress }: Item) => {
    if (!progress) return t('article.notStarted')
    if (progress.finishCount > 0 && !isStarted(progress)) return t('article.done')
    return progress.partCount > 1
      ? t('article.partOf', { number: progress.part + 1, total: progress.partCount })
      : t('article.sentenceOf', { number: progress.index + 1, total: progress.lineCount })
  }

  const open = (id: string, state?: ArticleLocationState) => {
    setNotice({ id, notice: { kind: 'resumed' } })
    onOpen(id, state)
  }
  const goOn = () => {
    if (last) open(last.id)
  }

  const start = ({ name, lines }: PasteResult, sameId?: string) => {
    setSession(undefined)
    savePasteDraft(undefined)
    leftFrom = undefined
    const id = sameId ?? createPastedArticle(name, lines)
    setNotice(sameId === undefined ? undefined : { id, notice: { kind: 'pastedBefore' } })
    onOpen(id)
  }
  const saveEdit = async ({ name, lines }: PasteResult) => {
    const article = session?.article
    setSession(undefined)
    if (article) await saveEditedArticle(article, name, lines)
  }
  usePaste((text) => setSession(createPasteSession(text)))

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
    const next =
      target === search
        ? isDown
          ? rows[isSearching ? 1 : 0]
          : undefined
        : !isDown && (at === 0 || (isSearching && at === 1))
        ? search
        : // From anywhere else, the first article is next.
          rows[Math.max(0, at) + (isDown ? 1 : -1)]
    event.preventDefault()
    next?.focus()
    if (next === rows[0]) listRef.current?.closest('[data-scroll]')?.scrollTo({ top: 0 })
  }
  const onKeyDownRef = useRef(onKeyDown)
  onKeyDownRef.current = onKeyDown

  const renderMenu = ({ id, name, text, progress }: Item) =>
    text && (
      <ArticleMenu
        name={name}
        onRestart={async () => {
          const article = await loadArticle(id)
          if (article && progress) saveProgress(startOver(article, progress))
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
          const undo = await deletePastedArticle(id)
          setMessage({ key: Date.now(), text: t('article.deleted', { name }), action: { name: t('wordBook.undo'), onClick: undo } })
        }}
      />
    )

  const renderName = (item: Item): ReactNode => (
    <span className="min-w-0 flex-1">
      <span
        translate={item.text ? 'no' : undefined}
        className="block truncate text-[15px] font-medium leading-6 text-gray-900 dark:text-gray-100"
      >
        {item.name}
      </span>
      <span className="block truncate text-[13px] leading-5 text-gray-500 dark:text-gray-400">
        {item.text ? `${t('common.wordCount', { total: item.text.wordCount.toLocaleString() })}，${getPlace(item)}` : item.detail}
      </span>
    </span>
  )

  const renderRow = (item: Item, list: RowList = 'other') => {
    const { id, library } = item
    const rowId = getRowId(id, list)
    const isPlaceShown = hasPlace(item.progress)
    return (
      <li
        key={id}
        data-row-id={rowId}
        className={`flex items-center border-b border-gray-200 dark:border-gray-700 ${
          shownBefore?.rowId === rowId ? 'animate-[rowBack_1.4s_ease-out] motion-reduce:animate-none' : ''
        }`}
      >
        <button
          type="button"
          data-row
          // Without the menu, the text ends where the line under it does.
          className={`${ROW} ${library ? '-mr-2' : ''}`}
          onClick={(e) => {
            leftFrom = { rowId, top: e.currentTarget.getBoundingClientRect().top }
            open(id)
          }}
          onPointerEnter={() => preloadArticle(id)}
          onFocus={() => preloadArticle(id)}
        >
          {renderName(item)}
          {library && (
            <span
              data-testid="place"
              className={`shrink-0 whitespace-nowrap text-[13px] tabular-nums ${
                isPlaceShown ? 'text-indigo-600 dark:text-indigo-300' : 'text-gray-500 dark:text-gray-400'
              }`}
            >
              {isPlaceShown
                ? `${isDone(item) ? '✓ ' : ''}${getPlace(item)}`
                : `${t(`article.levels.${library.level}`)} · ${t('common.wordCount', { total: library.wordCount.toLocaleString() })}`}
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
              if (found[0]) open(found[0].id)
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
        className="scroll-fade -mx-2 mt-1 min-h-0 flex-1 overflow-y-auto px-2 outline-none"
        onKeyDown={onKeyDown}
      >
        <div ref={listRef} className="w-full max-w-2xl pb-10">
          <p className="mb-5 text-[15px] text-gray-500 dark:text-gray-400">{t('article.intro')}</p>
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
              <div className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-1.5 py-0.5 dark:border-gray-700">
                <button
                  type="button"
                  data-row
                  className={ROW}
                  onClick={goOn}
                  onPointerEnter={() => preloadArticle(last.id)}
                  onFocus={() => preloadArticle(last.id)}
                >
                  {renderName(
                    last.library ? { ...last, detail: `${isEnglish ? last.library.author : last.library.title}，${getPlace(last)}` } : last,
                  )}
                </button>
                {/* The same as the row, for those who look for a button. */}
                <button type="button" tabIndex={-1} className={`gap-2 ${PRIMARY_BUTTON}`} onClick={goOn}>
                  {t('article.goOn')}
                  <kbd className="font-sans text-xs font-normal opacity-75">Enter</kbd>
                </button>
                {renderMenu(last)}
              </div>
            </section>
          )}

          {own.length > 0 && !isSearching && (
            <section aria-label={t('article.own')} className="mt-7">
              <h2 className={`mb-1 ${HEADING}`}>{t('article.own')}</h2>
              <ul>{shownOwn.map((item) => renderRow(item))}</ul>
              {own.length > shownOwn.length && (
                <button
                  type="button"
                  className="mt-1 rounded px-2 py-2 text-sm text-indigo-600 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-indigo-300"
                  onClick={() => setIsAllShown(true)}
                >
                  {t('article.showAll', { total: own.length })}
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

          <section aria-label={t('article.library')} className="mt-8">
            <div className="mb-1 flex flex-wrap items-center gap-x-4 gap-y-1">
              <h2 className={HEADING}>{t(isSearching ? 'article.search.results' : 'article.library')}</h2>
              {isSearching ? (
                <p role="status" className="py-1 text-[13px] text-gray-500 dark:text-gray-400">
                  {found.length > 0
                    ? t('article.search.found', { total: found.length })
                    : t('article.search.none', { query: query.trim() })}
                </p>
              ) : (
                <div role="group" aria-label={t('article.kind')} className="flex flex-wrap gap-1">
                  {articleKinds.map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={value === kind}
                      className={`rounded-full px-2.5 py-1 text-[13px] transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:hover:bg-gray-800 ${
                        value === kind
                          ? 'bg-gray-100 font-medium text-gray-900 dark:bg-gray-800 dark:text-gray-100'
                          : 'text-gray-500 dark:text-gray-400'
                      }`}
                      onClick={(e) => {
                        // Enter goes on with the last article, and the arrows go to the rows, unless the user came with Tab.
                        if (!isControlChosenByKeyboard())
                          e.currentTarget.closest<HTMLElement>('[data-scroll]')?.focus({ preventScroll: true })
                        setKind(value)
                        saveKind(value)
                      }}
                    >
                      {t(`article.kinds.${value}`)}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {isSearching && found.length === 0 && (
              <p className="text-[13px] text-gray-500 dark:text-gray-400">{t('article.search.noneHint')}</p>
            )}
            {isSearching || kind !== 'all' ? (
              <ul>{shownLibrary.map((item) => renderRow(item))}</ul>
            ) : (
              // The whole library is long. The headings say where in it the user is.
              LEVELS.map((level) => {
                const items = shownLibrary.filter(({ library }) => library?.level === level)
                return (
                  <div key={level} className="mt-5 first-of-type:mt-3">
                    <h3 className="pb-1 text-[13px] text-gray-500 dark:text-gray-400">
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
        onDone={session?.article ? saveEdit : start}
      />
    </PageFrame>
  )
}
