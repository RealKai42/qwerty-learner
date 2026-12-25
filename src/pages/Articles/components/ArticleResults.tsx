import { getTroubleWords } from '../../Sentence/session'
import { getTotals } from '../../Sentence/totals'
import type { Article, Outcome, Results } from '../article'
import { findUntyped, preloadArticle, toRecord } from '../article'
import { readKind } from '../articleState'
import TroubleWordCard from './TroubleWordCard'
import ShareResultButton from '@/components/ShareCard/ShareResultButton'
import { GHOST_BUTTON, OUTLINE_BUTTON, PRIMARY_BUTTON, TEXT_LINK } from '@/components/ui/styles'
import BackupReminder from '@/pages/Typing/components/ResultScreen/BackupReminder'
import type { LibraryArticle } from '@/resources/articles'
import { getByline, libraryArticles, needsCredit } from '@/resources/articles'
import { readAllProgress } from '@/utils/db/articles'
import type { SentenceMode } from '@/utils/db/sentences'
import { isDialogOpen, isKeyForControl, leaveControl } from '@/utils/hotkeys'
import { useEffect, useMemo, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'

const MAX_TROUBLE_WORDS = 9
/** Two quick presses of Enter at the end must not pass over the results. In milliseconds. */
const MIN_TIME_TO_GO_ON = 500
const LARGE = '!h-10 !px-5 !text-[15px]'
/** How much of the start of the article the share picture shows. */
const QUOTE_SENTENCES = 2

/** The next article of the library that was never finished, of the kind that the user has chosen. */
async function findNext({ library }: Article): Promise<LibraryArticle | undefined> {
  if (!library) return undefined
  const finished = new Set((await readAllProgress()).filter(({ finishCount }) => finishCount > 0).map(({ id }) => id))
  const place = libraryArticles.indexOf(library)
  const others = [...libraryArticles.slice(place + 1), ...libraryArticles.slice(0, place)].filter(({ id }) => !finished.has(id))
  const kind = readKind()
  return others.find((other) => other.kind === kind) ?? others[0]
}

type ArticleResultsProps = {
  article: Article
  outcome: Outcome
  results: Results
  onOpen: (id: string) => void
  onLeave: () => void
  onRestart: (mode?: SentenceMode) => void
  /** Goes on with the sentences that are not typed yet. */
  onGoOn: () => void
  /** Types only these sentences, by their place in the article. */
  onExercise: (indexes: number[], kind: 'untyped' | 'missed') => void
}

export default function ArticleResults(props: ArticleResultsProps) {
  const { article, outcome, results, onOpen, onLeave, onRestart, onGoOn, onExercise } = props
  const { t, i18n } = useTranslation()
  const { kind, mode, before } = outcome
  const { library, text } = article
  const record = useMemo(() => toRecord(results), [results])
  const { count, cleanCount, wpm, accuracy, seconds } = getTotals({ results: record })
  const troubleWords = useMemo(() => getTroubleWords({ results: record }).slice(0, MAX_TROUBLE_WORDS), [record])
  const untyped = useMemo(() => findUntyped(article, results), [article, results])
  const missed = useMemo(
    () => article.lines.flatMap(({ id }, index) => (results.get(id)?.mistakes.length ? index : [])),
    [article, results],
  )

  const [shownAt] = useState(() => performance.now())

  /** `undefined` until it is known, `null` when there is none. */
  const [next, setNext] = useState<LibraryArticle | null>()
  useEffect(() => {
    let isCurrent = true
    findNext(article).then((found) => {
      if (!isCurrent) return
      setNext(found ?? null)
      if (found) preloadArticle(found.id)
    })
    return () => {
      isCurrent = false
    }
  }, [article])

  const getName = ({ title, titleZh }: LibraryArticle) => (i18n.language === 'en' ? title : titleZh)
  const shareSource = useMemo(
    () => ({
      name: (library ? (i18n.language === 'en' ? library.title : library.titleZh) : text?.name) ?? '',
      wpm,
      accuracy,
      seconds,
      // Some licenses ask for more credit than fits on a picture, and the English of the Chinese classics is not by their authors.
      quote:
        library && !library.authorZh && !needsCredit(library)
          ? { lines: article.lines.slice(0, QUOTE_SENTENCES).map((line) => line.text), title: library.title, author: library.author }
          : undefined,
    }),
    [article, library, text, i18n.language, wpm, accuracy, seconds],
  )
  const [goOnText, goOn] =
    kind === 'open'
      ? count > 0
        ? [t('article.result.typeRest', { total: untyped.length }), onGoOn]
        : [t('article.restart'), () => onRestart()]
      : next
      ? [t('article.result.next', { name: getName(next) }), () => onOpen(next.id)]
      : [t('article.back'), onLeave]
  // Until the next article is known, Enter has nowhere to go.
  const isReady = kind === 'open' || next !== undefined

  useHotkeys(
    'enter',
    (event) => {
      if (isKeyForControl(event)) return
      event.preventDefault()
      // Still held down from the last sentence.
      if (event.repeat || !isReady || performance.now() - shownAt < MIN_TIME_TO_GO_ON) return
      leaveControl()
      goOn()
    },
    { ignoreEventWhen: isDialogOpen },
    [goOn, isReady],
  )

  const heading =
    kind === 'exercise'
      ? t(count > 0 ? 'article.result.exercise' : 'article.result.skipped')
      : kind === 'finished'
      ? t('article.result.finished')
      : count > 0
      ? t('article.result.open', { total: untyped.length })
      : t('article.result.skipped')
  const facts = [
    { value: `${count}`, name: t('sentence.result.sentences') },
    { value: `${cleanCount}`, name: t('sentence.result.clean') },
    { value: `${wpm}`, name: 'WPM', before: before && t('article.result.before', { value: before.wpm }) },
    { value: `${accuracy}%`, name: t('result.accuracy'), before: before && t('article.result.before', { value: `${before.accuracy}%` }) },
  ]
  const hasSkipped = kind === 'finished' && untyped.length > 0

  return (
    <div className="scroll-fade flex w-full flex-1 overflow-y-auto px-16">
      <section aria-label={t('result.label')} className="m-auto w-full max-w-2xl py-6">
        <h2 className="text-[26px] font-semibold leading-9 text-gray-900 dark:text-gray-100">{heading}</h2>
        <p className="mt-0.5 text-[15px] text-gray-500 dark:text-gray-400">
          {library ? getName(library) : text?.name}
          {hasSkipped && t('article.result.skippedSome', { total: untyped.length })}
        </p>
        {count > 0 && (
          <dl className="mt-6 flex gap-9">
            {facts.map(({ value, name, before }) => (
              <div key={name} className="flex flex-col">
                <dt className="order-2 text-[13px] text-gray-500 dark:text-gray-400">{name}</dt>
                <dd className="order-1 text-[26px] font-semibold tabular-nums leading-9 text-gray-900 dark:text-gray-100">{value}</dd>
                {before && <dd className="order-3 text-[13px] tabular-nums text-gray-500 dark:text-gray-400">{before}</dd>}
              </div>
            ))}
          </dl>
        )}
        {troubleWords.length > 0 && (
          <>
            <h3 className="mb-2.5 mt-7 text-[15px] font-semibold text-gray-900 dark:text-gray-100">{t('sentence.result.trouble')}</h3>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] gap-2.5">
              {troubleWords.map((word) => (
                <TroubleWordCard key={word.word} {...word} />
              ))}
            </ul>
          </>
        )}
        <div className="mt-7 flex flex-wrap gap-3">
          <button type="button" className={`gap-2 ${PRIMARY_BUTTON} ${LARGE} ${isReady ? '' : 'invisible'}`} onClick={goOn}>
            {goOnText}
            <kbd className="font-sans text-xs font-normal opacity-75">Enter</kbd>
          </button>
          {hasSkipped && (
            <button type="button" className={`${OUTLINE_BUTTON} ${LARGE}`} onClick={() => onExercise(untyped, 'untyped')}>
              {t('article.result.typeSkipped', { total: untyped.length })}
            </button>
          )}
          {kind === 'finished' && missed.length > 0 && (
            <button type="button" className={`${OUTLINE_BUTTON} ${LARGE}`} onClick={() => onExercise(missed, 'missed')}>
              {t('sentence.result.retry', { total: missed.length })}
            </button>
          )}
          {/* The whole text from memory would be too hard. Whoever wants that finds it in the menu. */}
          {kind === 'finished' && (
            <button type="button" className={`${OUTLINE_BUTTON} ${LARGE}`} onClick={() => onRestart(mode === 'copy' ? 'cloze' : mode)}>
              {t(mode === 'copy' ? 'article.result.againCloze' : 'article.result.again')}
            </button>
          )}
          {(kind === 'open' || next) && (
            <button type="button" className={`${OUTLINE_BUTTON} ${LARGE}`} onClick={onLeave}>
              {t('article.back')}
            </button>
          )}
          {wpm > 0 && <ShareResultButton source={shareSource} className={`${GHOST_BUTTON} ${LARGE}`} />}
        </div>
        {library && kind !== 'open' && (
          <p className="mt-6 text-[13px] text-gray-500 dark:text-gray-400">
            {t('article.result.source', { by: getByline(library, i18n.language === 'en') })}{' '}
            <a href={library.source} target="_blank" rel="noreferrer" className={`underline underline-offset-2 ${TEXT_LINK}`}>
              {library.source.replace('https://github.com/', '')}
            </a>
            {library.original && (
              <>
                {' · '}
                <a href={library.original} target="_blank" rel="noreferrer" className={`underline underline-offset-2 ${TEXT_LINK}`}>
                  {t('article.result.original')}
                </a>
              </>
            )}
            {library.license && (
              <>
                {' · '}
                {library.licenseUrl ? (
                  <a href={library.licenseUrl} target="_blank" rel="noreferrer" className={`underline underline-offset-2 ${TEXT_LINK}`}>
                    {t('article.license', { name: library.license })}
                  </a>
                ) : (
                  t(`article.licenses.${library.license}`, library.license)
                )}
              </>
            )}
            {/* With the changes, it is too much for one line. */}
            <span className={library.changes ? 'mt-0.5 block' : undefined}>
              {library.changes
                ? t('article.result.changes', {
                    list: library.changes.map((change) => t(`article.changes.${change}`)).join(t('article.separator')),
                  })
                : ''}
              {' · '}
              {t(library.authorZh ? 'article.aiEnglish' : 'article.ai')}
            </span>
          </p>
        )}
        <BackupReminder className="mt-7" />
      </section>
    </div>
  )
}
