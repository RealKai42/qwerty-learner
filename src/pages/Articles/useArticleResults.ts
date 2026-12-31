import type { TroubleWord } from '../Sentence/session'
import { getTroubleWords } from '../Sentence/session'
import { getTotals } from '../Sentence/totals'
import type { Article, Outcome, Results } from './article'
import { findUntyped, preloadArticle, toRecord } from './article'
import type { ArticleLocationState } from './articleState'
import { readKind } from './articleState'
import type { Meaning } from './meanings'
import { isDone } from './useArticleList'
import type { LibraryArticle } from '@/resources/articles'
import { libraryArticles, needsCredit } from '@/resources/articles'
import { getChapterTextName } from '@/utils/chapterTexts'
import type { IArticleText } from '@/utils/db/articles'
import { readAllProgress, readArticleTexts } from '@/utils/db/articles'
import type { SentenceMode } from '@/utils/db/sentences'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'

/** How much of the start of the article the share picture shows. */
const QUOTE_SENTENCES = 2

type NextArticle = { id: string; name: string; nameZh: string }

/** The article of the user that is not finished, the latest first. */
async function findNextOwn(id: string): Promise<NextArticle | undefined> {
  const [texts, all] = await Promise.all([readArticleTexts(), readAllProgress()])
  const progress = new Map(all.map((item) => [item.id, item]))
  const getTime = ({ id, createdAt }: IArticleText) => progress.get(id)?.usedAt ?? createdAt
  const [next] = texts
    .filter((text) => text.id !== id && !isDone({ id: text.id, name: text.name, text, progress: progress.get(text.id) }))
    .sort((a, b) => getTime(b) - getTime(a))
  return next && { id: next.id, name: next.name, nameZh: next.name }
}

/** The next article of the library that was never finished, of the kind that the user has chosen. */
async function findNext({ id, library }: Article): Promise<NextArticle | undefined> {
  if (!library) return findNextOwn(id)
  if (library.chapterText) return undefined
  const finished = new Set((await readAllProgress()).filter(({ finishCount }) => finishCount > 0).map(({ id }) => id))
  const place = libraryArticles.indexOf(library)
  const others = [...libraryArticles.slice(place + 1), ...libraryArticles.slice(0, place)].filter(({ id }) => !finished.has(id))
  const kind = readKind()
  const next = others.find((other) => other.kind === kind) ?? others[0]
  return next && { id: next.id, name: next.title, nameZh: next.titleZh }
}

export type ArticleResultsProps = {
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

/** What the end of an article says, and the ways to go on. */
export function useArticleResults(props: ArticleResultsProps) {
  const { article, outcome, results, onOpen, onLeave, onRestart, onGoOn, onExercise } = props
  const { t, i18n } = useTranslation()
  const { kind, mode, before } = outcome
  const { library, text } = article
  // Opened from the list, the text of a chapter leads back there, and not to the next chapter.
  const { isFromList } = (useLocation().state as ArticleLocationState | null) ?? {}
  const leaveText = t(library?.chapterText && !isFromList ? 'result.next' : 'article.back')
  const record = useMemo(() => toRecord(results), [results])
  const { count, cleanCount, wpm, accuracy, seconds } = getTotals({ results: record })
  const troubleWords = useMemo(() => getTroubleWords({ results: record }), [record])
  const untyped = useMemo(() => findUntyped(article, results), [article, results])
  const missed = useMemo(
    () => article.lines.flatMap(({ id }, index) => (results.get(id)?.mistakes.length ? index : [])),
    [article, results],
  )

  /** `undefined` until it is known, `null` when there is none. */
  const [next, setNext] = useState<NextArticle | null>()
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

  /** Another language than English has the meanings with the text. */
  const findMeaning = (text: string): Meaning | undefined => {
    const { dict, forms } = library?.chapterText ?? {}
    const form = forms?.[text.toLowerCase()]
    return dict && form ? { word: { name: form[0], trans: [form[1]], usphone: '', ukphone: '' }, dict } : undefined
  }

  const getName = ({ title, titleZh }: LibraryArticle) => (i18n.language === 'en' ? title : titleZh)
  const shareSource = useMemo(
    () => ({
      name: (library ? (i18n.language === 'en' ? library.title : library.titleZh) : text?.name) ?? '',
      wpm,
      accuracy,
      seconds,
      // The text of a chapter is no book, and the picture would not say who wrote it.
      // Some licenses ask for more credit than fits on a picture, and the English of the Chinese classics is not by their authors.
      quote:
        library && !library.chapterText && !library.authorZh && !needsCredit(library)
          ? { lines: article.lines.slice(0, QUOTE_SENTENCES).map((line) => line.text), title: library.title, author: library.author }
          : undefined,
    }),
    [article, library, text, i18n.language, wpm, accuracy, seconds],
  )
  const [goOnText, goOn]: [string, () => void] =
    kind === 'open'
      ? count > 0
        ? [t('article.result.typeRest', { total: untyped.length }), onGoOn]
        : [t('article.restart'), () => onRestart()]
      : library?.chapterText
        ? [leaveText, onLeave]
        : next
          ? [t('article.result.next', { name: i18n.language === 'en' ? next.name : next.nameZh }), () => onOpen(next.id)]
          : [leaveText, onLeave]
  const isReady = kind === 'open' || next !== undefined

  const title =
    kind === 'exercise'
      ? t(count > 0 ? 'article.result.exercise' : 'article.result.skipped')
      : kind === 'finished'
        ? t(library?.chapterText ? 'chapterText.finished' : 'article.result.finished')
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

  /** What else there is to do, the most useful first. */
  const others = [
    ...(hasSkipped
      ? [{ text: t('article.result.typeSkipped', { total: untyped.length }), onClick: () => onExercise(untyped, 'untyped') }]
      : []),
    ...(kind === 'finished' && missed.length > 0
      ? [{ text: t('sentence.result.retry', { total: missed.length }), onClick: () => onExercise(missed, 'missed') }]
      : []),
    // The whole text from memory would be too hard. Whoever wants that finds it in the menu.
    ...(kind === 'finished'
      ? [
          {
            text: t(
              mode === 'copy'
                ? library?.chapterText?.words.length && !library.chapterText.language
                  ? 'chapterText.againCloze'
                  : 'article.result.againCloze'
                : 'article.result.again',
            ),
            onClick: () => onRestart(mode === 'copy' ? 'cloze' : mode),
          },
        ]
      : []),
    ...(kind === 'open' || next ? [{ text: leaveText, onClick: onLeave }] : []),
  ]

  return {
    title,
    findMeaning,
    place: `${library?.chapterText ? `${getChapterTextName(library.id)}${t('common.comma')}` : ''}${(library ? getName(library) : text?.name) ?? ''}${
      hasSkipped ? t('article.result.skippedSome', { total: untyped.length }) : ''
    }`,
    facts: count > 0 ? facts : [],
    troubleTitle: t('sentence.result.trouble'),
    troubleWords,
    /** Until the next article is known, there is nowhere to go. */
    main: { text: goOnText, onClick: goOn, isReady },
    others,
    shareSource: wpm > 0 ? shareSource : undefined,
    count,
    untyped,
    missed,
    /** `undefined` until it is known. */
    next,
  }
}

type Action = { text: string; onClick: () => void }
export type ArticleResultsView = Pick<
  ReturnType<typeof useArticleResults>,
  'title' | 'place' | 'troubleTitle' | 'findMeaning' | 'shareSource'
> & {
  facts: { value: string; name: string; before?: string }[]
  troubleWords: (TroubleWord & { isLooked?: boolean })[]
  main: Action & { isReady: boolean }
  others: Action[]
}
