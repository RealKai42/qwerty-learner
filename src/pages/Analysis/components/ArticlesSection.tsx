import { formatDay, formatDuration, formatNumber, formatPercent } from '../format'
import { getCopySpeedName } from '../getCopySpeedName'
import type { ArticleStats, RoundStats, TextStats } from '../stats/collectTexts'
import { getTextAccuracy, getTextSpeed, isFinishedArticle } from '../stats/collectTexts'
import Chips from './Chips'
import { Figure, Section, Totals } from './Section'
import { GHOST_BUTTON } from '@/components/ui/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { useIsPhone } from '@/hooks/useIsPhone'
import { getArticleUrl } from '@/pages/Articles/articleState'
import { toDay } from '@/utils/review/schedule'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

const SHOWN_COUNT = 5
const MAX_WORDS = 12
/** A second round is faster from this many words per minute on. Less is chance. */
const MIN_GAIN = 2

/** The rounds that can be compared: all of the article, with the English in view, in the same place as the last one. */
function getFullRounds({ rounds }: ArticleStats): RoundStats[] {
  const full = rounds.filter(({ isComplete, mode }) => isComplete && mode === 'copy')
  const last = full[full.length - 1]
  return full.filter(({ device }) => device === last.device)
}

function Rounds({ rounds }: { rounds: RoundStats[] }) {
  const speeds = rounds.map(getTextSpeed)
  const max = Math.max(...speeds)
  return (
    <span className="flex h-6 items-end gap-[3px]" aria-hidden>
      {speeds.slice(-6).map((speed, i, shown) => (
        <span
          key={i}
          className="w-1.5 rounded-t-xs"
          style={{ height: `${Math.max(15, (speed / max) * 100)}%`, background: `var(--stage-${i === shown.length - 1 ? 2 : 1})` }}
        />
      ))}
    </span>
  )
}

function ArticleRow({ article, today }: { article: ArticleStats; today: number }) {
  const { t, i18n } = useTranslation()
  const isPhone = useIsPhone()
  const navigate = useNavigate()
  const state = useNextPageState()
  const { id, name, nameZh, rounds, progress, lineCount } = article
  const full = getFullRounds(article)
  const last = rounds[rounds.length - 1]
  const shown = full[full.length - 1] ?? last
  const finishCount = Math.max(progress?.finishCount ?? 0, rounds.filter(({ isComplete }) => isComplete).length)
  const gain = full.length > 1 ? Math.round(getTextSpeed(full[full.length - 1])) - Math.round(getTextSpeed(full[0])) : 0
  const isInRound = !last.isComplete && lineCount !== undefined

  const status = [
    finishCount > 0 && t('analysis.articles.finished', { total: finishCount }),
    isInRound && t('analysis.articles.inRound', { share: formatPercent(last.lineCount / lineCount) }),
  ]
    .filter(Boolean)
    .join(t('analysis.texts.comma'))
  const title = i18n.language === 'en' || !nameZh ? name : nameZh
  const subtitle = i18n.language === 'en' || !nameZh ? undefined : name

  return (
    <li>
      <button
        type="button"
        disabled={name === undefined}
        onClick={() => navigate(getArticleUrl(id), { state: { ...state, isFromList: false } })}
        className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 rounded-lg px-2 py-2.5 text-left transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400 enabled:hover:bg-gray-100 dark:enabled:hover:bg-gray-800 md:grid-cols-[minmax(0,1fr)_9rem_3rem_5.5rem_3.5rem]"
      >
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-medium text-gray-900 dark:text-gray-100">
            {title ?? t('analysis.articles.deleted')}
          </span>
          <span className="block truncate text-[13px] text-gray-500 dark:text-gray-400">
            {subtitle && !isPhone && `${subtitle} · `}
            {formatDay(toDay(new Date(last.lastTime * 1000)), today)}
          </span>
        </span>
        <span className="hidden text-sm text-gray-600 dark:text-gray-300 md:block">{status}</span>
        <span className="hidden md:block">{full.length > 1 && <Rounds rounds={full} />}</span>
        <span className="text-right text-sm tabular-nums text-gray-900 dark:text-gray-100">
          {Math.round(getTextSpeed(shown))} WPM
          {gain >= MIN_GAIN && (
            <span className="block text-[13px] text-indigo-600 dark:text-indigo-300">{t('analysis.articles.gain', { value: gain })}</span>
          )}
        </span>
        <span className="hidden text-right text-sm tabular-nums text-gray-500 dark:text-gray-400 md:block">
          {formatPercent(getTextAccuracy(shown))}
        </span>
      </button>
    </li>
  )
}

/** The articles: which ones are typed to the end, and whether a second round was faster. */
export default function ArticlesSection({ texts, today }: { texts: TextStats; today: number }) {
  const { t } = useTranslation()
  const [isShowingAll, setIsShowingAll] = useState(false)
  const { articles, articleTotals: totals, articleMistakes } = texts
  const finished = articles.filter(isFinishedArticle)
  const copySpeed = Math.round(getTextSpeed(texts.articleCopy))

  const gains = articles.flatMap((article) => {
    const full = getFullRounds(article)
    return full.length > 1 ? Math.round(getTextSpeed(full[full.length - 1])) - Math.round(getTextSpeed(full[0])) : []
  })
  const fasterCount = gains.filter((gain) => gain >= MIN_GAIN).length
  const note =
    gains.length > 0 && fasterCount > 0
      ? t('analysis.articles.again', { total: gains.length, faster: fasterCount })
      : t('analysis.articles.note')

  return (
    <Section
      id="stats-articles"
      share="books"
      title={
        finished.length > 0
          ? t('analysis.articles.title', { total: finished.length })
          : t('analysis.articles.started', { total: articles.length })
      }
      note={`${note}${t('analysis.articles.openRow')}`}
    >
      <Totals
        totals={[
          { name: t('analysis.texts.typed'), value: formatNumber(totals.count), unit: t('analysis.texts.lines') },
          { name: t('analysis.texts.time'), ...formatDuration(totals.ms / 1000) },
          ...(copySpeed > 0 ? [{ name: getCopySpeedName(texts.articleCopy, t), value: `${copySpeed}`, unit: 'WPM' }] : []),
        ]}
      />
      <ul className="-mx-2 mt-5">
        {articles.slice(0, isShowingAll ? undefined : SHOWN_COUNT).map((article) => (
          <ArticleRow key={article.id} article={article} today={today} />
        ))}
      </ul>
      {articles.length > SHOWN_COUNT && !isShowingAll && (
        <button type="button" className={`mt-1 px-2! ${GHOST_BUTTON}`} onClick={() => setIsShowingAll(true)}>
          {t('analysis.articles.showAll', { total: articles.length })}
        </button>
      )}
      <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t('analysis.articles.rowsNote')}</p>
      {articleMistakes.length > 0 && (
        <div className="mt-9">
          <Figure title={t('analysis.articles.mistakes')} note={t('analysis.texts.mistakesNote')}>
            <Chips words={articleMistakes.slice(0, MAX_WORDS)} />
          </Figure>
        </div>
      )}
    </Section>
  )
}
