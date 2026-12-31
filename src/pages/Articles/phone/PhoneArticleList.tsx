import SaveFailed from '../../Sentence/components/SaveFailed'
import { preloadArticle } from '../article'
import type { ArticleLocationState, ArticleNotice } from '../articleState'
import { articleNoticeAtom } from '../articleState'
import { countWords } from '../cleanText'
import ArticleSearchInput from '../components/ArticleSearchInput'
import LibrarySources from '../components/LibrarySources'
import { parseDraft } from '../draft'
import { createPastedArticle } from '../pasteArticle'
import type { PasteDraft } from '../pasteDraft'
import { findOwnName, readPasteDraft, savePasteDraft } from '../pasteDraft'
import { chooseWordsOf, deleteOwn, restartOwn } from '../study/list'
import { openPastedText } from '../study/paste'
import { createStudy } from '../study/study'
import type { ArticleItem, ArticleListData } from '../useArticleList'
import { getActiveStudy, hasPlace, isDone, useArticleList, useArticleListData } from '../useArticleList'
import { useArticleSaving } from '../useArticleSaving'
import { useChapterTextItems } from '../useChapterTextItems'
import { useIsPasteAsked } from '../usePaste'
import PasteSheet from './PasteSheet'
import ToastRow from '@/components/ToastRow'
import UndoToast from '@/components/UndoToast'
import PhoneFrame from '@/components/phone/PhoneFrame'
import PhoneWaiting from '@/components/phone/PhoneWaiting'
import PracticeHeader from '@/components/phone/PracticeHeader'
import Sheet from '@/components/phone/Sheet'
import { PHONE_BUTTON, PHONE_ICON_BUTTON, toPill } from '@/components/phone/styles'
import { FOCUS_RING } from '@/components/ui/styles'
import { runWhenClosed } from '@/hooks/useCloseOnBack'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useScrollMemory } from '@/hooks/usePageMemory'
import SaveFailureNotice from '@/pages/Typing/components/SaveFailureNotice'
import PhoneMenu from '@/pages/Typing/phone/PhoneMenu'
import { getArticleUrl } from '@/utils/articleUrl'
import { useSetAtom } from 'jotai'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import IconClipboard from '~icons/tabler/clipboard-text'
import IconDots from '~icons/tabler/dots'
import IconX from '~icons/tabler/x'

const LEVELS = [1, 2, 3] as const
const HEADING = 'text-[15px] font-semibold text-foreground'
/** How long a message is on show, in milliseconds. */
const MESSAGE_TIME = 8000

/** The articles on a phone: the one to go on with, those of the user, and the library. */
export default function PhoneArticleList() {
  const { t } = useTranslation()
  useDocumentTitle(t('article.tabTitle'))
  const { hasFailed, retry } = useArticleSaving()
  const data = useArticleListData()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  return (
    <PhoneFrame>
      {hasFailed ? <SaveFailed text={t('article.saveFailed')} onRetry={retry} /> : <SaveFailureNotice />}
      <header className="shrink-0">
        <PracticeHeader tab="articles" place={{ name: t('article.library') }} onMenu={() => setIsMenuOpen(true)} />
        <PhoneMenu isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} isText />
      </header>
      {data ? <List data={data} /> : <PhoneWaiting />}
    </PhoneFrame>
  )
}

type Message = { text: string; undo: () => void }

function List({ data }: { data: ArticleListData }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const setNotice = useSetAtom(articleNoticeAtom)
  const list = useArticleList(data)
  const chapterTexts = useChapterTextItems(data)
  const { query, isSearching, last, shownOwn, ownCount, pickedItems, shown, kind, kinds, getPlace } = list
  const [draft, setDraft] = useState(readPasteDraft)
  const [isPasting, setIsPasting] = useState(useIsPasteAsked())
  const [chosen, setChosen] = useState<ArticleItem>()
  const [message, setMessage] = useState<Message>()
  const pageRef = useRef<HTMLDivElement | null>(null)
  const scrollRef = useScrollMemory<HTMLDivElement>('articles')

  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(undefined), MESSAGE_TIME)
    return () => window.clearTimeout(timer)
  }, [message])

  const open = (id: string, kind: ArticleNotice['kind'] = 'resumed', way?: ArticleLocationState['way']) => {
    setNotice({ id, notice: { kind } })
    navigate(getArticleUrl(id), { state: { isFromList: true, way } })
  }

  const renderRow = (item: ArticleItem) => {
    const { id, name, detail, text, library, progress } = item
    const isPlaceShown = hasPlace(progress)
    return (
      <li key={id} className="flex items-center border-b border-border">
        <button
          type="button"
          className={`flex min-h-[3.75rem] min-w-0 flex-1 items-center gap-3 py-2 text-left ${FOCUS_RING}`}
          onClick={() => open(id)}
          onPointerDown={() => preloadArticle(id)}
        >
          <span className="min-w-0 flex-1">
            <span
              translate={text ? 'no' : undefined}
              className="line-clamp-2 text-base leading-6 font-medium wrap-break-word text-foreground"
            >
              {name}
            </span>
            <span className="block truncate text-[13px] leading-5 text-muted-foreground">
              {text ? `${t('common.wordCount', { total: text.wordCount.toLocaleString() })}${t('common.comma')}${getPlace(item)}` : detail}
            </span>
          </span>
          {(library || (item.isChapterText && isPlaceShown)) && (
            <span
              className={`shrink-0 text-[13px] whitespace-nowrap tabular-nums ${isPlaceShown ? 'text-brand' : 'text-muted-foreground'}`}
            >
              {isPlaceShown
                ? `${isDone(item) ? '✓ ' : ''}${getPlace(item)}`
                : library &&
                  `${t(`article.levels.${library.level}`)}${t('common.comma')}${t('common.wordCount', { total: library.wordCount.toLocaleString() })}`}
            </span>
          )}
        </button>
        {text && renderMore(item)}
      </li>
    )
  }
  const renderMore = (item: ArticleItem) => (
    <button
      type="button"
      className={`${PHONE_ICON_BUTTON} -mr-3 min-w-11`}
      aria-label={t('article.more', { name: item.name })}
      onClick={() => setChosen(item)}
    >
      <IconDots className="h-5 w-5" />
    </button>
  )

  return (
    <>
      <div
        ref={(element) => {
          pageRef.current = element
          scrollRef(element)
        }}
        tabIndex={-1}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-column pt-1 pb-[calc(1.5rem+env(safe-area-inset-bottom))] outline-hidden"
      >
        <ArticleSearchInput
          query={query}
          onSearch={(query) => {
            list.setQuery(query)
            // The best results are at the top.
            pageRef.current?.scrollTo({ top: 0 })
          }}
          onOpenFirst={() => {
            // The keyboard is over the results. They are what the user wants to see.
            if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
          }}
        />
        {isSearching ? (
          <section aria-label={t('article.search.results')}>
            <p role="status" className="pt-3 pb-1 text-[13px] text-muted-foreground">
              {shown.length > 0
                ? t('article.search.found', { total: shown.length })
                : `${t('article.search.none', { query: query.trim() })}。${t('article.search.noneHint')}`}
            </p>
            <ul>{shown.map(renderRow)}</ul>
          </section>
        ) : (
          <>
            {last && (
              <section aria-label={t('article.goOn')} className="mt-3 flex items-center rounded-xl border border-border pr-3.5">
                <button
                  type="button"
                  className={`flex min-w-0 flex-1 items-center gap-3 rounded-xl py-3 pl-3.5 text-left ${FOCUS_RING}`}
                  onClick={() => open(last.id)}
                  onPointerDown={() => preloadArticle(last.id)}
                >
                  <span className="min-w-0 flex-1">
                    <span
                      translate={last.text ? 'no' : undefined}
                      className="line-clamp-2 text-base leading-6 font-medium wrap-break-word text-foreground"
                    >
                      {last.name}
                    </span>
                    <span className="block truncate text-[13px] leading-5 text-muted-foreground">{getPlace(last)}</span>
                  </span>
                  <span className="flex h-8 shrink-0 items-center rounded-full bg-primary px-3 text-[15px] font-medium text-primary-foreground">
                    {t(getActiveStudy(last.progress) ? 'study.list.goOn' : 'article.goOn')}
                  </span>
                </button>
                {last.text && renderMore(last)}
              </section>
            )}
            <PasteEntry
              draft={draft}
              onOpen={() => setIsPasting(true)}
              onDiscard={(draft) => {
                const keep = (draft: PasteDraft | undefined) => {
                  savePasteDraft(draft)
                  setDraft(draft)
                }
                keep(undefined)
                setMessage({ text: t('article.paste.discarded'), undo: () => keep(draft) })
              }}
            />
            {chapterTexts && chapterTexts.shown.length > 0 && (
              <section aria-label={chapterTexts.title} className="mt-5">
                <h2 className={HEADING}>{chapterTexts.title}</h2>
                <ul>{chapterTexts.shown.map(renderRow)}</ul>
                {chapterTexts.total > chapterTexts.shown.length && (
                  <button type="button" className={`h-11 text-[15px] text-brand ${FOCUS_RING}`} onClick={chapterTexts.showAll}>
                    {t('article.showAll', { total: chapterTexts.total })}
                  </button>
                )}
              </section>
            )}
            {shownOwn.length > 0 && (
              <section aria-label={t('article.own')} className="mt-5">
                <h2 className={HEADING}>{t('article.own')}</h2>
                <ul>{shownOwn.map(renderRow)}</ul>
                {ownCount > shownOwn.length && (
                  <button type="button" className={`h-11 text-[15px] text-brand ${FOCUS_RING}`} onClick={list.showAllOwn}>
                    {t('article.showAll', { total: ownCount })}
                  </button>
                )}
              </section>
            )}
            {pickedItems.length > 0 && (
              <section aria-label={t('article.picks')} className="mt-5">
                <h2 className={HEADING}>{t('article.picks')}</h2>
                <ul>{pickedItems.map(renderRow)}</ul>
              </section>
            )}
            <section aria-label={t('article.library')} className="mt-5">
              <h2 className={HEADING}>{t(chapterTexts && !chapterTexts.isEnglish ? 'article.libraryEnglish' : 'article.library')}</h2>
              <div
                role="group"
                aria-label={t('article.kind')}
                className="-mx-column flex scrollbar-none gap-1 overflow-x-auto overscroll-x-contain px-[calc(var(--column)-0.25rem)] [&::-webkit-scrollbar]:hidden"
              >
                {kinds.map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={kind === value}
                    className={`flex h-11 min-w-11 shrink-0 items-center justify-center rounded-lg ${FOCUS_RING}`}
                    onClick={() => list.setKind(value)}
                  >
                    <span className={toPill(kind === value)}>{t(`article.kinds.${value}`)}</span>
                  </button>
                ))}
              </div>
              {kind !== 'all' ? (
                <ul>{shown.map(renderRow)}</ul>
              ) : (
                // The whole library is long. The headings say where in it the user is.
                LEVELS.map((level) => {
                  const items = shown.filter(({ library }) => library?.level === level)
                  return (
                    <div key={level} className="mt-4 first-of-type:mt-2">
                      <h3 className="text-[13px] text-muted-foreground">
                        {t('article.levelCount', { level: t(`article.levels.${level}`), total: items.length })}
                      </h3>
                      <ul>{items.map(renderRow)}</ul>
                    </div>
                  )
                })
              )}
              <LibrarySources />
            </section>
          </>
        )}
      </div>
      <ToastRow className="px-column not-empty:pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
        {message && (
          <UndoToast
            text={message.text}
            onUndo={() => {
              message.undo()
              setMessage(undefined)
            }}
          />
        )}
      </ToastRow>
      <PasteSheet
        isOpen={isPasting}
        onClose={() => setIsPasting(false)}
        draft={draft}
        onChange={setDraft}
        onPasted={async (text) => {
          const opened = await openPastedText(text)
          if (!opened) return false
          setIsPasting(false)
          runWhenClosed(() => open(opened.id, opened.isOld ? 'pastedBefore' : 'resumed', opened.way))
          return true
        }}
        onStart={(name, lines, isCode, sameId) => {
          savePasteDraft(undefined)
          setIsPasting(false)
          const id = sameId ?? createPastedArticle(name, lines, isCode ? undefined : createStudy())
          runWhenClosed(() => open(id, sameId === undefined ? 'resumed' : 'pastedBefore'))
        }}
      />
      <OwnArticleSheet
        item={chosen}
        onClose={() => setChosen(undefined)}
        onWords={async (item) => {
          const way = await chooseWordsOf(item)
          runWhenClosed(() => open(item.id, 'resumed', way))
        }}
        onRestart={async (item) => {
          await restartOwn(item)
          runWhenClosed(() => open(item.id))
        }}
        onDelete={async (item) => {
          const { name } = item
          const undo = await deleteOwn(item)
          setMessage({ text: t('article.deleted', { name }), undo })
        }}
      />
    </>
  )
}

type PasteEntryProps = {
  draft: PasteDraft | undefined
  onOpen: () => void
  onDiscard: (draft: PasteDraft) => void
}

/** Opens the box for a text of the user, or goes on with the one that is waiting there. */
function PasteEntry({ draft, onOpen, onDiscard }: PasteEntryProps) {
  const { t } = useTranslation()
  const waiting = useMemo(() => {
    if (!draft) return undefined
    const { lines } = parseDraft(draft.text, draft.isTypedByHand)
    return lines.length > 0 ? { draft, name: draft.name || findOwnName(draft), wordCount: countWords(lines) } : undefined
  }, [draft])
  return (
    <div className="mt-3 flex items-center rounded-xl border border-border">
      <button
        type="button"
        className={`flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-xl px-3.5 py-2 text-left text-base text-secondary-foreground ${FOCUS_RING}`}
        onClick={onOpen}
      >
        <IconClipboard className="h-5 w-5 shrink-0 text-muted-foreground" />
        {waiting ? (
          <span className="min-w-0">
            <span translate="no" className="block truncate font-medium text-foreground">
              {waiting.name}
            </span>
            <span className="block text-[13px] leading-5 text-muted-foreground">
              {t('article.paste.draft', { words: waiting.wordCount.toLocaleString() })}
            </span>
          </span>
        ) : (
          <span className="min-w-0">
            <span className="block font-medium text-foreground">{t('study.paste.open')}</span>
            <span className="block text-[13px] leading-5 text-muted-foreground">{t('study.paste.detail')}</span>
          </span>
        )}
      </button>
      {waiting && (
        <button
          type="button"
          className={`${PHONE_ICON_BUTTON} min-w-11`}
          aria-label={t('article.paste.discard')}
          onClick={() => onDiscard(waiting.draft)}
        >
          <IconX className="h-5 w-5" />
        </button>
      )}
    </div>
  )
}

type OwnArticleSheetProps = {
  item: ArticleItem | undefined
  onClose: () => void
  onWords: (item: ArticleItem) => void
  onRestart: (item: ArticleItem) => void
  onDelete: (item: ArticleItem) => void
}

/** What the user can do with an article of their own. The text is only changed on a computer. */
function OwnArticleSheet({ item, onClose, onWords, onRestart, onDelete }: OwnArticleSheetProps) {
  const { t } = useTranslation()
  // The name stays while the sheet goes away.
  const lastRef = useRef(item)
  if (item) lastRef.current = item
  const study = getActiveStudy(lastRef.current?.progress)
  const choose = (action: (item: ArticleItem) => void) => () => {
    if (item) action(item)
    onClose()
  }
  return (
    <Sheet isOpen={!!item} onClose={onClose} title={lastRef.current?.name ?? ''}>
      <div className="flex flex-col gap-2.5">
        <button type="button" className={PHONE_BUTTON} onClick={choose(onWords)}>
          {t(study?.words.length ? 'study.changeWords' : 'study.chooseWords')}
        </button>
        <button type="button" className={PHONE_BUTTON} onClick={choose(onRestart)}>
          {t(study ? 'study.list.restart' : 'article.restart')}
        </button>
        <button type="button" className={`${PHONE_BUTTON} text-destructive!`} onClick={choose(onDelete)}>
          {t('article.delete')}
        </button>
      </div>
    </Sheet>
  )
}
