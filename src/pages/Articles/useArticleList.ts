import { isStarted, isTypedBefore, isTypedToTheEnd } from './article'
import { articleKinds, readKind, saveKind } from './articleState'
import type { ArticlePick } from './pickArticles'
import { readArticlePicks } from './readArticlePicks'
import { finishTypedArticle } from './rounds'
import { isNameFound, searchLibrary } from './searchArticles'
import { getUnlearned, leaveChoice } from './study/study'
import { useArticleSaving } from './useArticleSaving'
import { usePageMemory } from '@/hooks/usePageMemory'
import type { LibraryArticle } from '@/resources/articles'
import { libraryArticles } from '@/resources/articles'
import type { IArticleProgress, IArticleText } from '@/utils/db/articles'
import { readAllProgress, readArticleTexts } from '@/utils/db/articles'
import type { IStudy } from '@/utils/db/study'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** How many articles of the user are on show before a click on "all". */
const MAX_OWN = 3

/** How many of the practiced words a recommended article shows. */
const MAX_PICK_WORDS = 5

export type ArticleListData = {
  texts: IArticleText[]
  progress: ReadonlyMap<string, IArticleProgress>
  picks: ArticlePick[]
}

const isUnfinished = (progress: IArticleProgress) => {
  const study = getActiveStudy(progress)
  return isTypedToTheEnd(progress) && (!study || (study.step === 'text' && study.view === 'type'))
}

/** What the list needs, or nothing until it is read. */
export function useArticleListData(): ArticleListData | undefined {
  const { version } = useArticleSaving()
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
  const unfinished = data && Array.from(data.progress.values()).filter(isUnfinished)
  const unfinishedKey = unfinished?.map(({ round }) => round).join()
  const unfinishedRef = useRef(unfinished)
  unfinishedRef.current = unfinished
  useEffect(() => {
    unfinishedRef.current?.forEach(finishTypedArticle)
  }, [unfinishedKey])

  return data && picks && { ...data, picks }
}

export type ArticleItem = {
  id: string
  name: string
  detail?: string
  library?: LibraryArticle
  text?: IArticleText
  /** A text of a chapter, which is in none of the other lists. */
  isChapterText?: boolean
  progress?: IArticleProgress
}

/** For someone who learns the words of an article before it is read. */
export function getActiveStudy(progress?: IArticleProgress) {
  if (!progress) return undefined
  const study = progress.study && leaveChoice(progress.study)
  // A look at the words does not take the place of what was typed.
  const isOnlyTyped = study?.step === 'typing' || (study?.step === 'new' && isTypedBefore(progress))
  return isOnlyTyped ? undefined : study
}

export const hasPlace = (progress?: IArticleProgress) => !!progress && isTypedBefore(progress)
export const isDone = ({ progress }: ArticleItem) => {
  const study = getActiveStudy(progress)
  if (study?.step === 'end') return true
  // One that was finished before the texts could be read is still at its start.
  const isAtStart = !study || (study.step === 'text' && study.view === 'type' && study.unit === 0)
  return isAtStart && !!progress && progress.finishCount > 0 && !isStarted(progress)
}
const isInProgress = (item: ArticleItem) => {
  const { progress, text } = item
  if (getActiveStudy(progress)) return !isDone(item)
  return progress ? isStarted(progress) || (!!text && progress.finishCount === 0) : !!text
}
const getTime = ({ progress, text }: ArticleItem) => progress?.usedAt ?? text?.createdAt ?? 0

/** The articles in the order of the list, those of the user before those of the library. */
export function useArticleList({ texts, progress, picks }: ArticleListData) {
  const { t, i18n } = useTranslation()
  const isEnglish = i18n.language === 'en'
  const [kind, setKind] = useState(readKind)
  const [isAllShown, setIsAllShown] = usePageMemory('articles/all', false)
  // It is still there after a look at one of the results.
  const [query, setQuery] = usePageMemory('articles/query', '')
  const isSearching = query.trim() !== ''

  const ownItems: ArticleItem[] = texts.map((text) => ({ id: text.id, name: text.name, text, progress: progress.get(text.id) }))
  const libraryItems: ArticleItem[] = libraryArticles.map((library) => ({
    id: library.id,
    name: isEnglish ? library.title : library.titleZh,
    // A search for an author shows the name that was found.
    detail: isEnglish ? library.author : isSearching ? `${library.authorZh ?? library.author}：${library.about}` : library.about,
    library,
    progress: progress.get(library.id),
  }))
  const last = [...ownItems, ...libraryItems].filter(isInProgress).sort((a, b) => getTime(b) - getTime(a))[0] as ArticleItem | undefined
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

  const pickedItems = picks.flatMap(({ id, words }): ArticleItem[] => {
    const item = libraryById.get(id)
    if (!item || hasPlace(item.progress)) return []
    const shownWords = words.slice(0, MAX_PICK_WORDS).join(t('article.separator'))
    return [{ ...item, detail: t('article.practicedWords', { total: words.length, words: shownWords }) }]
  })

  const describeStudy = (study: IStudy, { index, lineCount }: IArticleProgress) => {
    const { step, count, starts, unit, words } = study
    if (step === 'new') return count ? t('study.list.chosen', { count }) : t('study.list.notStarted')
    if (step === 'end') return t('study.list.done')
    const countStarts = (starts: IStudy['starts']) => new Set(starts.filter((start) => start !== null)).size
    const total = countStarts(starts)
    if (total > 1) return t('study.sectionOf', { number: Math.max(1, countStarts(starts.slice(0, unit + 1))), total })
    if (step !== 'text') return t('study.list.learned', { learned: words.length - getUnlearned(study).length, total: words.length })
    return t('study.sentenceOf', { number: index + 1, total: lineCount })
  }
  const getPlace = (item: ArticleItem) => {
    const { progress, text } = item
    if (!progress) return t('article.notStarted')
    if (text && isDone(item)) return t('study.list.done')
    const study = getActiveStudy(progress)
    if (study) return describeStudy(study, progress)
    if (progress.finishCount > 0 && !isStarted(progress)) return t('article.done')
    // Its sections are only known with its text.
    if (text) return t('study.sentenceOf', { number: progress.index + 1, total: progress.lineCount })
    return progress.partCount > 1
      ? t('article.partOf', { number: progress.part + 1, total: progress.partCount })
      : t('article.sentenceOf', { number: progress.index + 1, total: progress.lineCount })
  }

  return {
    query,
    setQuery,
    isSearching,
    kinds: articleKinds,
    kind,
    setKind: (kind: (typeof articleKinds)[number]) => {
      setKind(kind)
      saveKind(kind)
    },
    /** The one to go on with. */
    last,
    ownCount: own.length,
    shownOwn,
    showAllOwn: () => setIsAllShown(true),
    pickedItems,
    /** What the search has found, or the library in the chosen kind. */
    shown: shownLibrary,
    getPlace,
  }
}
