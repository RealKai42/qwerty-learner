import ArticlesSection from './components/ArticlesSection'
import HoverTips from './components/HoverTips'
import KeyboardSection from './components/KeyboardSection'
import PracticeSection from './components/PracticeSection'
import SentencesSection from './components/SentencesSection'
import SpeedSection from './components/SpeedSection'
import WordsSection from './components/WordsSection'
import YearReviewBand from './components/YearReviewBand'
import { useStats } from './hooks/useStats'
import styles from './index.module.css'
import StatsShareDialog from './share/StatsShareDialog'
import { getPosters } from './share/getPosters'
import type { PosterKind } from './share/posters'
import { ShareContext } from './share/shareContext'
import { hasKeyboardStats } from './stats/summarize'
import PageFrame, { EmptyMessage } from '@/components/PageFrame'
import { toPill } from '@/components/phone/styles'
import { Button } from '@/components/ui/button'
import { FOCUS_RING, SURFACE } from '@/components/ui/styles'
import { useBackToPractice } from '@/hooks/useBackToPractice'
import { useIsPhone } from '@/hooks/useIsPhone'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import { useScrollMemory } from '@/hooks/usePageMemory'
import { isOpenDarkModeAtom } from '@/store'
import { recordShareAction } from '@/utils'
import { toDay } from '@/utils/review/schedule'
import { useSetAtom } from 'jotai'
import { useCallback, useMemo, useState } from 'react'
import type { UIEvent } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import IconShare from '~icons/tabler/share-2'

const GROUPS = ['words', 'sentences', 'articles', 'practice', 'speed', 'keyboard'] as const

export default function Analysis() {
  const { t, i18n } = useTranslation()
  const setIsOpenDarkMode = useSetAtom(isOpenDarkModeAtom)
  const isPhone = useIsPhone()
  const stats = useStats()
  const [today] = useState(() => toDay(new Date()))

  const onBack = useBackToPractice()
  const scrollRef = useScrollMemory<HTMLDivElement>('analysis')
  useHotkeys('ctrl+d', () => setIsOpenDarkMode((old) => !old), { enableOnFormTags: true, preventDefault: true })
  useLeaveOnEscape(onBack)

  const [sharing, setSharing] = useState<{ kind: PosterKind; dictId?: string }>()
  const sharedDict = sharing?.dictId
  const posters = useMemo(
    () => (stats && stats.days.size > 0 ? getPosters(stats, today, t, i18n.language, { dictId: sharedDict }) : []),
    [stats, today, t, i18n.language, sharedDict],
  )
  const openShare = useCallback((kind: PosterKind, dictId?: string) => {
    recordShareAction('open', `stats-${kind}`)
    setSharing({ kind, dictId })
  }, [])
  const share = useMemo(() => ({ kinds: new Set(posters.map(({ kind }) => kind)), open: openShare }), [posters, openShare])

  const showGroup = (group: string) => {
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    document.getElementById(`stats-${group}`)?.scrollIntoView({ behavior })
  }

  const [currentGroup, setCurrentGroup] = useState<string>(GROUPS[0])
  /** The group that fills the upper part of the page. */
  const followScroll = (event: UIEvent<HTMLElement>) => {
    const page = event.currentTarget
    const { top, height } = page.getBoundingClientRect()
    const isAbove = (group: string) =>
      (document.getElementById(`stats-${group}`)?.getBoundingClientRect().top ?? Infinity) < top + height / 3
    // The last one can be too short to get there.
    const isAtEnd = page.scrollTop > 0 && page.scrollHeight - page.scrollTop - page.clientHeight < 2
    setCurrentGroup(GROUPS.filter((group) => isAbove(group) || (isAtEnd && document.getElementById(`stats-${group}`))).pop() ?? GROUPS[0])
  }

  const has = {
    words: !!stats && stats.words.length > 0,
    sentences: !!stats && stats.texts.sentences.length > 0,
    articles: !!stats && stats.texts.articles.length > 0,
    practice: true,
    speed: true,
    // The keyboard needs some practice first.
    keyboard: !!stats && hasKeyboardStats(stats),
  }
  const isEmpty = !!stats && stats.days.size === 0
  const groups = GROUPS.filter((group) => has[group])
  const shownGroup = groups.find((group) => group === currentGroup) ?? groups[0]
  return (
    <PageFrame
      title={t('analysis.title')}
      meta={isPhone ? t('phone.recordsHere') : undefined}
      actions={
        stats &&
        !isEmpty && (
          <nav
            aria-label={t('analysis.title')}
            className="flex phone:-mx-1 phone:min-w-0 phone:flex-1 phone:scrollbar-none phone:gap-1 phone:overflow-x-auto"
          >
            {groups.map((group) => (
              <button
                key={group}
                type="button"
                aria-current={isPhone && group === shownGroup ? 'true' : undefined}
                onClick={() => showGroup(group)}
                className={`h-8 rounded-md px-2.5 text-sm whitespace-nowrap text-secondary-foreground hover:text-foreground ${SURFACE} ${FOCUS_RING} phone:h-11 phone:min-w-11 phone:px-0`}
              >
                {isPhone ? (
                  <span className={toPill(group === shownGroup)}>{t(`analysis.groups.${group}`)}</span>
                ) : (
                  t(`analysis.groups.${group}`)
                )}
              </button>
            ))}
          </nav>
        )
      }
      sideAction={
        stats &&
        !isEmpty &&
        posters.length > 0 && (
          <Button
            type="button"
            aria-label={t('analysis.share.button')}
            variant="outline"
            className="ml-1 gap-1.5 px-3 phone:border-0"
            onClick={() => openShare(posters[0].kind)}
          >
            <IconShare className="h-4 w-4 phone:h-5 phone:w-5" />
            {/* The dialog gives the focus back to what was pressed, and that must not be this span. */}
            <span className="pointer-events-none phone:hidden">{t('analysis.share.button')}</span>
          </Button>
        )
      }
      onClose={onBack}
    >
      {/* Only long-time users have enough records to see it. */}
      {stats === undefined && (
        <p role="status" className={`${styles.loading} flex flex-1 items-center justify-center pb-16 text-sm text-muted-foreground`}>
          {t('analysis.loading')}
        </p>
      )}
      {stats === null && <EmptyMessage title={t('errorBook.loadFailed')} detail={t('analysis.loadFailedDetail')} />}
      {isEmpty && <EmptyMessage title={t('analysis.empty')} detail={t('analysis.emptyDetail')} onPractice={onBack} art="stats" />}
      {stats && !isEmpty && (
        <ShareContext.Provider value={share}>
          {/* As wide as the text. The page below is wider, for what comes out of its edges. */}
          <div aria-hidden className="mt-5 h-px shrink-0 bg-border phone:-mx-column phone:mt-0" />
          <HoverTips>
            <div
              ref={scrollRef}
              onScroll={isPhone ? followScroll : undefined}
              tabIndex={-1}
              className={`${styles.page} customized-scrollbar -mx-3 flex-1 divide-y divide-border overflow-x-hidden overflow-y-auto scroll-fade px-3 outline-hidden phone:-mx-column phone:overscroll-contain phone:px-column`}
            >
              <YearReviewBand days={stats.days} />
              {has.words && <WordsSection stats={stats} today={today} />}
              {has.sentences && <SentencesSection texts={stats.texts} />}
              {has.articles && <ArticlesSection texts={stats.texts} today={today} />}
              <PracticeSection stats={stats} today={today} />
              <SpeedSection stats={stats} today={today} />
              <KeyboardSection stats={stats} />
            </div>
          </HoverTips>
        </ShareContext.Provider>
      )}
      {sharing && <StatsShareDialog posters={posters} initialKind={sharing.kind} onClose={() => setSharing(undefined)} />}
    </PageFrame>
  )
}
