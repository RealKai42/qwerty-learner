import Bottom from './Bottom'
import LearnedLink from './LearnedLink'
import ProgressLine from './ProgressLine'
import { CLICK_PAUSE } from './useCards'
import { useEnter } from './useEnter'
import { useOpenGallery } from './useOpenGallery'
import { WordDetail, WordDialog } from '@/components/WordDetail'
import { PHONE_BUTTON, PHONE_PRIMARY_BUTTON } from '@/components/phone/styles'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { FOCUS_RING } from '@/components/ui/styles'
import { useIsPhone } from '@/hooks/useIsPhone'
import { loadPracticeWords } from '@/pages/ErrorBook/loadPracticeWords'
import BackupReminder from '@/pages/Typing/components/ResultScreen/BackupReminder'
import HomeScreenTip from '@/pages/Typing/phone/HomeScreenTip'
import { memorizeConfigAtom } from '@/store/memorizeAtom'
import type { PracticeWord } from '@/store/wordBookAtom'
import type { DaySummary, PlanSettings } from '@/utils/memorize'
import { isEnglish } from '@/utils/memorize'
import { MORE_NEW_WORDS } from '@/utils/memorize/plan'
import { useSetAtom } from 'jotai'
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconChevronRight from '~icons/tabler/chevron-right'

type SummaryProps = {
  summary: DaySummary
  settings: PlanSettings
  /** The way to the words of another language. */
  otherReview?: ReactNode
  /** Whether another language is practiced, and only the English words that are due were asked. */
  isBesideLanguage?: boolean
  /** Whether the user has just done the last card, and does not only come back to the page. */
  hasFinished: boolean
  /** Returns whether there were more words. */
  onMore: () => Promise<boolean>
  /** The last word, when it was marked as known. */
  known?: string
  /** Takes back the last answer. Missing when there is none to take back. */
  onUndo?: () => void
  onClose: () => void
}

/** All of today is done, or there was nothing to do. */
export default function Summary({
  summary,
  settings,
  otherReview,
  isBesideLanguage = false,
  hasFinished,
  known,
  onMore,
  onUndo,
  onClose,
}: SummaryProps) {
  const { t, i18n } = useTranslation()
  const isPhone = useIsPhone()
  const setConfig = useSetAtom(memorizeConfigAtom)
  const [opened, setOpened] = useState<PracticeWord>()
  const [hasNoMore, setHasNoMore] = useState(false)
  const forgotten = useForgotten(summary.forgotten)
  const { todayCount, recalledCount, newCount, tomorrowCount, streak, leftCount, metCount } = summary
  const gap = i18n.language === 'zh' ? '' : ' '

  const canHaveNew = settings.source === 'wordBook' || isEnglish(settings.place?.dictId)
  const isWordBookEmpty = settings.source === 'wordBook' && summary.progress?.totalCount === 0
  // Those who want no new words only get the ones that they have practiced.
  const wantsNew = settings.newPerDay > 0
  const canHaveMore = leftCount > 0 || (wantsNew ? canHaveNew && !hasNoMore && !isWordBookEmpty : metCount > 0)
  const isLoadingRef = useRef(false)
  const more = async () => {
    if (isLoadingRef.current) return
    isLoadingRef.current = true
    if (!(await onMore())) setHasNoMore(true)
    isLoadingRef.current = false
  }
  const openGallery = useOpenGallery()
  // The second click of a double click on the last card would leave the page.
  const openedAtRef = useRef(performance.now())
  const onClick = (action: () => void) => () => {
    if (performance.now() - openedAtRef.current >= CLICK_PAUSE) action()
  }
  useEnter(onClose, { hasSpace: false })

  const parts = [
    t('memorize.done.detail', { recalled: recalledCount }),
    newCount > 0 && t('memorize.done.detailNew', { total: newCount }),
    streak > 1 && t('memorize.done.streak', { total: streak }),
  ].filter(Boolean)
  const note =
    leftCount > 0
      ? t('memorize.done.left', { total: leftCount })
      : !wantsNew
        ? undefined
        : isWordBookEmpty
          ? t('memorize.done.wordBookEmpty')
          : !canHaveNew && !isBesideLanguage
            ? t('memorize.done.notEnglish')
            : hasNoMore
              ? t(settings.source === 'wordBook' ? 'memorize.done.noMoreWordBook' : 'memorize.done.noMore')
              : undefined
  const tomorrow = tomorrowCount > 0 ? t('memorize.done.tomorrow', { total: tomorrowCount }) : t('memorize.done.tomorrowNone')
  const isGalleryOffered = settings.source === 'dict' && wantsNew && !canHaveMore && !isBesideLanguage
  const moreText =
    leftCount > 0
      ? t('memorize.done.moreReviews')
      : t('memorize.done.more', { total: wantsNew ? MORE_NEW_WORDS : Math.min(MORE_NEW_WORDS, metCount) })
  const other = canHaveMore
    ? { text: moreText, onClick: more }
    : wantsNew && isWordBookEmpty
      ? { text: t('memorize.done.useDict'), onClick: () => setConfig({ source: 'dict' }) }
      : isGalleryOffered
        ? { text: t('memorize.done.gallery'), onClick: openGallery }
        : undefined

  const knownNote = known && (
    <p role="status" className="mt-3 text-[13px] text-muted-foreground">
      {t('memorize.knownDone', { word: known })}
    </p>
  )
  const buttons = isPhone ? (
    knownNote
  ) : (
    <div className="mt-7">
      <div className="flex gap-3">
        <Button type="button" size="lg" onClick={onClick(onClose)} className="gap-2">
          {t('memorize.done.back')}
          <Kbd isOnColor>Enter</Kbd>
        </Button>
        {other && (
          <Button type="button" size="lg" variant="outline" onClick={onClick(other.onClick)}>
            {other.text}
          </Button>
        )}
        {onUndo && (
          <Button type="button" size="lg" variant="ghost" onClick={onClick(onUndo)} className="text-muted-foreground">
            {t('memorize.undoLast')}
          </Button>
        )}
      </div>
      {knownNote}
    </div>
  )

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {todayCount === 0 ? (
          <div className="mx-auto my-auto w-full max-w-[560px] py-4">
            <h2 className="text-[28px] leading-9 font-semibold text-foreground">{t('memorize.done.titleNone')}</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-secondary-foreground">{note ?? tomorrow}</p>
            {summary.hasLearned && <LearnedLink className="mt-3 text-[15px]" />}
            {buttons}
            {otherReview}
          </div>
        ) : (
          <div className="mx-auto my-auto w-full max-w-[560px] py-4">
            <h2 className="text-[28px] leading-9 font-semibold text-foreground">{t('memorize.done.title', { total: todayCount })}</h2>
            <p className="mt-2 text-[15px] text-secondary-foreground tabular-nums">{parts.join(t('common.comma'))}</p>
            {forgotten.length > 0 && (
              <section className="mt-6">
                <h3 className="text-[13px] font-medium text-muted-foreground">{t('memorize.done.forgotten')}</h3>
                <ul className="mt-1.5 divide-y divide-border border-y border-border">
                  {forgotten.map((word) => (
                    <li key={word.name}>
                      <button
                        type="button"
                        aria-label={t('memorize.done.open', { word: word.name })}
                        onClick={onClick(() => setOpened(word))}
                        className={`group flex w-full items-baseline gap-4 py-2 text-left text-[15px] phone:py-3 ${FOCUS_RING}`}
                      >
                        <span
                          lang="en"
                          translate="no"
                          className="w-40 shrink-0 font-medium wrap-break-word text-foreground transition-colors group-hover:text-brand phone:w-32"
                        >
                          {word.name}
                        </span>
                        <span className="line-clamp-2 min-w-0 flex-1 text-muted-foreground">{word.trans.join('；')}</span>
                        <IconChevronRight className="h-4 w-4 shrink-0 self-center text-faint-foreground" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <p className="mt-5 text-[15px] leading-relaxed text-secondary-foreground">
              {tomorrow}
              {note && `${gap}${note}`}
            </p>
            {summary.progress && (
              <ProgressLine
                progress={summary.progress}
                settings={settings}
                className="mt-2 text-[15px] leading-relaxed text-muted-foreground tabular-nums"
              />
            )}
            {summary.hasLearned && <LearnedLink className="mt-2 text-[15px]" />}
            {buttons}
            {otherReview}
            {hasFinished && (
              <>
                {isPhone && <HomeScreenTip />}
                <BackupReminder className={isPhone ? 'mt-4' : 'mt-7'} />
              </>
            )}
          </div>
        )}
      </div>
      {isPhone && (
        <Bottom>
          <div className="flex gap-2.5">
            {other && (
              <button type="button" className={PHONE_BUTTON} onClick={onClick(other.onClick)}>
                {other.text}
              </button>
            )}
            <button type="button" className={PHONE_PRIMARY_BUTTON} onClick={onClick(onClose)}>
              {t('memorize.done.back')}
            </button>
          </div>
          {onUndo && (
            <Button type="button" variant="ghost" onClick={onClick(onUndo)} className="mx-auto mt-1 flex text-muted-foreground low:mt-0">
              {t('memorize.undoLast')}
            </Button>
          )}
        </Bottom>
      )}
      <WordDialog
        item={opened}
        getName={({ name }) => name}
        getLabel={({ name }) => t('memorize.done.open', { word: name })}
        onClose={() => setOpened(undefined)}
      >
        {(word) => <WordDetail word={word} dictId={word.dict} language="en" />}
      </WordDialog>
    </>
  )
}

/** The words with their meanings. Without a connection, there is no list. */
function useForgotten(words: DaySummary['forgotten']): PracticeWord[] {
  const [loaded, setLoaded] = useState<PracticeWord[]>([])
  useEffect(() => {
    let isStale = false
    loadPracticeWords(words)
      .then((list) => !isStale && setLoaded(list))
      .catch((error) => console.error('Failed to load the forgotten words:', error))
    return () => {
      isStale = true
    }
  }, [words])
  return loaded
}
