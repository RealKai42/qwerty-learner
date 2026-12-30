import SidebarMark from './SidebarMark'
import { SURFACE } from '@/components/ui/styles'
import { useGalleryState, useNextPageState, usePracticePath } from '@/hooks/useBackToPractice'
import { useLeaveArticle } from '@/hooks/useLeaveArticle'
import { useYearReview } from '@/hooks/useYearReview'
import {
  AnalysisPage,
  ArticlesPage,
  DailyWordsPage,
  ErrorBookPage,
  GalleryPage,
  MemorizePage,
  SentencePage,
  WordBookPage,
  YearReviewPage,
} from '@/pages'
import { recordAnalysisAction, recordErrorBookAction } from '@/utils'
import { isChapterTextId } from '@/utils/chapterTexts'
import { REVIEW_PATH, REVIEW_YEAR } from '@/utils/yearReview'
import type { ComponentType, MouseEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import IconSentences from '~icons/tabler/align-left'
import IconBookmarks from '~icons/tabler/bookmarks'
import IconGallery from '~icons/tabler/books'
import IconYear from '~icons/tabler/calendar-star'
import IconMemorize from '~icons/tabler/cards'
import IconChartBar from '~icons/tabler/chart-bar'
import IconArticles from '~icons/tabler/file-text'
import IconWords from '~icons/tabler/letter-case'
import IconNotebook from '~icons/tabler/notebook'
import IconDailyWords from '~icons/tabler/puzzle'

const ITEM =
  // In a low window, all of them still fit.
  'relative flex h-[52px] [@media(min-height:725.02px)_and_(max-height:790px)]:h-[46px] [@media(max-height:725px)]:h-10 w-full shrink-0 flex-col items-center justify-center gap-1 rounded-lg text-[11px] leading-none transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring max-lg:[&:lang(en)]:text-[10px] lg:text-xs lg:leading-none'
const ITEM_OFF = `text-muted-foreground hover:text-foreground ${SURFACE}`
const ITEM_ON = 'font-semibold text-foreground'
const ICON = 'h-5 w-5 shrink-0'
const SEPARATOR = 'my-1 h-px w-8 shrink-0 bg-border'

const PRACTICES = [
  { name: 'words', path: '/', Icon: IconWords, preload: undefined },
  { name: 'sentences', path: '/sentences', Icon: IconSentences, preload: SentencePage.preload },
  { name: 'articles', path: '/articles', Icon: IconArticles, preload: ArticlesPage.preload },
] as const

const PAGES = [
  {
    path: '/error-book',
    Icon: IconNotebook,
    text: 'sidebar.errorBook',
    label: 'header.openErrorBook',
    preload: ErrorBookPage.preload,
    record: () => recordErrorBookAction('open'),
  },
  {
    path: '/word-book',
    Icon: IconBookmarks,
    text: 'sidebar.wordBook',
    label: 'wordBook.open',
    preload: WordBookPage.preload,
    record: undefined,
  },
  {
    path: '/analysis',
    Icon: IconChartBar,
    text: 'sidebar.statistics',
    label: 'header.statistics',
    preload: AnalysisPage.preload,
    record: () => recordAnalysisAction('open'),
  },
] as const

/** Pages that belong to the practice they were opened from, which stays marked. */
const PRACTICE_SUBPAGES = ['/known-words']

/** Pages that were opened from the gallery, or show a part of it. */
const GALLERY_SUBPAGES = ['/import-dict', '/own-dict']

/**
 * What there is to practice, and the pages beside it. It is in the same place on all of them. It lies over the empty
 * edge of the practice, which stays in the middle of the window. The parent has to be positioned.
 */
export default function PracticeSidebar({ children }: { children?: ReactNode }) {
  const { t } = useTranslation()
  const { pathname, search, state } = useLocation()
  const isInChapterText = pathname === '/articles' && isChapterTextId(new URLSearchParams(search).get('id'))
  const isInArticle = pathname === '/articles' && search !== '' && !isInChapterText
  const leaveArticle = useLeaveArticle()
  const practicePath = usePracticePath()
  const nextPageState = useNextPageState()
  const galleryState = useGalleryState()
  const hasYearReview = useYearReview()
  const isAtGallery = pathname === '/gallery'
  const isAtMemorize = pathname === '/memorize'
  const isAtDailyWords = pathname === '/daily-words'

  return (
    <div className="absolute inset-y-0 left-0 z-20 flex w-12 scrollbar-none flex-col items-center gap-1 overflow-y-auto scroll-fade px-0.5 pt-2 pb-6 lg:w-[76px] lg:px-2 max-lg:[&:lang(en)]:w-14">
      <nav aria-label={t('sentence.switch.label')} className="flex w-full shrink-0 flex-col gap-1">
        {PRACTICES.map(({ name, path, Icon, preload }) => (
          <SidebarLink
            key={path}
            to={path}
            Icon={Icon}
            text={t(`sentence.switch.${name}`)}
            current={
              pathname === path && !isInArticle && !isInChapterText
                ? 'page'
                : (isInChapterText ? '/' : practicePath) === path &&
                    (isInArticle || isInChapterText || PRACTICE_SUBPAGES.includes(pathname))
                  ? 'true'
                  : undefined
            }
            preload={preload}
            // Back to the list, as Esc does, and not a second list in the history.
            onClick={isInArticle && path === '/articles' ? leaveArticle : undefined}
          />
        ))}
        {/* What to practice them with. */}
        <SidebarLink
          to="/gallery"
          Icon={IconGallery}
          text={t('sidebar.gallery')}
          current={isAtGallery ? 'page' : GALLERY_SUBPAGES.includes(pathname) ? 'true' : undefined}
          state={isAtGallery ? state : galleryState}
          preload={GalleryPage.preload}
        />
      </nav>
      <span aria-hidden="true" className={SEPARATOR} />
      {/* The words to remember, over all chapters. It leads back to the practice, as the pages below do. */}
      <SidebarLink
        to="/memorize"
        Icon={IconMemorize}
        text={t('sidebar.memorize')}
        label={t('memorize.title')}
        // The list of the learned words belongs to it.
        current={isAtMemorize ? 'page' : pathname === '/learned-words' ? 'true' : undefined}
        state={isAtMemorize ? state : nextPageState}
        preload={MemorizePage.preload}
      />
      {/* Something to play beside the practice. */}
      <SidebarLink
        to="/daily-words"
        Icon={IconDailyWords}
        text={t('sidebar.dailyWords')}
        label={t('dailyWords.title')}
        current={isAtDailyWords ? 'page' : undefined}
        state={isAtDailyWords ? state : nextPageState}
        preload={DailyWordsPage.preload}
      />
      <span aria-hidden="true" className={SEPARATOR} />
      <nav aria-label={t('sidebar.pages')} className="flex w-full shrink-0 flex-col gap-1">
        {PAGES.map(({ path, Icon, text, label, preload, record }) => (
          <SidebarLink
            key={path}
            to={path}
            Icon={Icon}
            text={t(text)}
            label={t(label)}
            current={pathname === path ? 'page' : undefined}
            // The page that opens leads back to this practice. The page on show keeps its own way.
            state={pathname === path ? state : nextPageState}
            preload={preload}
            onClick={pathname === path ? undefined : record}
          />
        ))}
        {hasYearReview && (
          <SidebarLink
            to={REVIEW_PATH}
            Icon={IconYear}
            text={t('sidebar.yearReview')}
            label={t('yearReview.title', { year: REVIEW_YEAR })}
            current={undefined}
            state={nextPageState}
            preload={YearReviewPage.preload}
          />
        )}
      </nav>
      {/* A tool of the page on show, not another page. */}
      {children && <span aria-hidden="true" className={SEPARATOR} />}
      {children}
    </div>
  )
}

type SidebarLinkProps = {
  to: string
  Icon: ComponentType<{ className?: string }>
  /** A word or two, to fit under the icon. */
  text: string
  label?: string
  current: 'page' | 'true' | undefined
  state?: object
  preload?: () => Promise<unknown>
  /** A click that opens a new tab does not call it. */
  onClick?: (event: MouseEvent) => void
}

function SidebarLink({ to, Icon, text, label, current, state, preload, onClick }: SidebarLinkProps) {
  return (
    <Link
      to={to}
      state={state}
      aria-label={label}
      aria-current={current}
      // Without a connection, the page is loaded again when it is opened.
      onPointerEnter={() => preload?.().catch(() => undefined)}
      onClick={(e) => {
        // The focus would take the next Space or Enter from the practice.
        e.currentTarget.blur()
        if (!(e.ctrlKey || e.metaKey || e.shiftKey)) onClick?.(e)
      }}
      className={`${ITEM} ${current ? ITEM_ON : ITEM_OFF}`}
    >
      {current && <SidebarMark path={to} />}
      <Icon className={`${ICON} ${current ? 'text-brand' : ''}`} />
      <SidebarText text={text} />
    </Link>
  )
}

/** Four characters in bold are as wide as the narrow bar. */
function SidebarText({ text }: { text: string }) {
  return <span className={text.length > 3 ? 'whitespace-nowrap max-lg:text-[10px]' : ''}>{text}</span>
}

type SidebarButtonProps = {
  Icon: ComponentType<{ className?: string }>
  /** A word or two, to fit under the icon. */
  text: string
  label: string
  onClick: () => void
}

export function SidebarButton({ Icon, text, label, onClick }: SidebarButtonProps) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={`${ITEM} ${ITEM_OFF}`}>
      <Icon className={ICON} />
      <SidebarText text={text} />
    </button>
  )
}
