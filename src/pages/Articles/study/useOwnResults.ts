import type { TroubleWord } from '../../Sentence/session'
import type { ArticleResultsProps, ArticleResultsView } from '../useArticleResults'
import { useArticleResults } from '../useArticleResults'
import { loadMeanings } from './loadWords'
import { MAX_AT_ONCE, getLooked, getUnlearned } from './study'
import type { OwnArticle } from './useStudy'
import { useStudy } from './useStudy'
import { showNotice } from '@/store/noticeAtom'
import type { IArticleProgress } from '@/utils/db/articles'
import type { StudyWord } from '@/utils/db/study'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** More buttons than these are hard to choose from. */
const MAX_OTHERS = 4

export type OwnResultsProps = ArticleResultsProps & {
  article: OwnArticle
  progress: IArticleProgress
  /** After the progress has changed, with another page as the next one. */
  onReopen: () => void
}

/** The end of an article of the user: what was learned and typed, and the words that were looked up or hard to type. */
export function useOwnResults(props: OwnResultsProps): ArticleResultsView {
  const { article, progress, results, outcome, onOpen, onLeave, onRestart, onGoOn, onExercise, onReopen } = props
  const { t } = useTranslation()
  const base = useArticleResults(props)
  const page = useStudy({ article, progress, results })
  const { study, index, isIndexMissing, words } = page
  const { count, untyped, missed, next, troubleWords } = base
  const isExercise = outcome.kind === 'exercise'

  const looked = getLooked(study, article.lines)
  const trouble = study.end?.isPracticed && !isExercise ? [] : troubleWords
  // The names of the words are only known with their meanings.
  const [areMeaningsRead, setAreMeaningsRead] = useState(false)
  const keys = words ? trouble.flatMap(({ word }) => page.findKey(word) ?? []) : []
  const keyList = keys.join()
  const isIndexReady = !!words
  useEffect(() => {
    if (!index || !isIndexReady) return
    let isCurrent = true
    loadMeanings(index, keyList ? keyList.split(',') : [])
      .catch((error) => console.error('加载释义时出错：', error))
      .finally(() => isCurrent && setAreMeaningsRead(true))
    return () => {
      isCurrent = false
    }
  }, [index, isIndexReady, keyList])
  const found = useMemo(() => {
    const names = new Set<string>()
    return areMeaningsRead
      ? trouble.flatMap(({ word }): StudyWord[] => {
          const found = page.findTyped(word)
          if (!found || names.has(found.name)) return []
          names.add(found.name)
          return [found]
        })
      : []
    // The rest is the same for as long as the page is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [areMeaningsRead, keyList])
  const lookedNames = new Set(looked.map(({ name }) => name))
  const added = found.filter(({ name }) => !lookedNames.has(name))
  const learnCount = looked.length + added.length

  const isBusyRef = useRef(false)
  const learn = async () => {
    if (isBusyRef.current) return
    isBusyRef.current = true
    try {
      await page.learnLooked(added)
      onReopen()
    } catch (error) {
      console.error('保存生词时出错：', error)
      showNotice(t('ownDict.saveFailed'))
      isBusyRef.current = false
    }
  }
  const change = (action: () => void) => () => {
    action()
    onReopen()
  }

  const rest = getUnlearned(study)
  const learnedCount = study.words.length - rest.length
  const goOn = next ? { text: t('study.end.next'), onClick: () => onOpen(next.id) } : { text: t('article.back'), onClick: onLeave }
  const main =
    learnCount > MAX_AT_ONCE
      ? { text: t('study.end.learnFirst', { count: MAX_AT_ONCE }), onClick: () => void learn() }
      : learnCount > 0
        ? { text: t('study.end.learn', { count: learnCount }), onClick: () => void learn() }
        : goOn
  const isFinished = outcome.kind === 'finished'
  const others = (
    [
      untyped.length > 0 &&
        !isExercise && {
          text: t(count === 0 ? 'study.end.type' : isFinished ? 'article.result.typeSkipped' : 'article.result.typeRest', {
            total: untyped.length,
          }),
          onClick: () => (count === 0 ? onRestart() : isFinished ? onExercise(untyped, 'untyped') : onGoOn()),
        },
      isFinished && {
        text: t(outcome.mode === 'copy' ? 'article.result.againCloze' : 'article.result.again'),
        onClick: () => onRestart(outcome.mode === 'copy' ? 'cloze' : outcome.mode),
      },
      main !== goOn && goOn,
      isFinished &&
        missed.length > 0 && {
          text: t('sentence.result.retry', { total: missed.length }),
          onClick: () => onExercise(missed, 'missed'),
        },
      // One kind of words at a time: these come when the others are learned.
      main === goOn &&
        rest.length > 0 && {
          text:
            rest.length > MAX_AT_ONCE
              ? t('study.end.firstWords', { total: rest.length, count: MAX_AT_ONCE })
              : t('study.end.restWords', { count: rest.length }),
          onClick: change(() => page.learnAgain(rest)),
        },
      count === 0 && { text: t('study.end.readAgain'), onClick: change(page.readAgain) },
      !!next && { text: t('article.back'), onClick: onLeave },
    ] as (ArticleResultsView['others'][number] | false)[]
  ).flatMap((action) => action || [])

  const typedWords = new Set(trouble.map(({ word }) => word.toLowerCase()))
  const isShownAlready = ({ name, form }: StudyWord) => typedWords.has(form.toLowerCase()) || found.some((word) => word.name === name)
  return {
    ...base,
    title: isExercise ? base.title : t('study.end.title'),
    facts: isExercise
      ? base.facts
      : [
          { value: article.text.wordCount.toLocaleString(), name: t('study.end.words') },
          ...(learnedCount > 0 ? [{ value: `${learnedCount}`, name: t('study.end.learnedWords') }] : []),
          ...base.facts.slice(2),
        ],
    troubleTitle: looked.length === 0 ? base.troubleTitle : t(trouble.length > 0 ? 'study.end.trouble' : 'study.end.lookedWords'),
    troubleWords: [
      ...looked
        .filter((word) => !isShownAlready(word))
        .map(({ form }): TroubleWord & { isLooked: boolean } => ({ word: form, count: 0, isLooked: true })),
      ...trouble,
    ],
    main: { ...main, isReady: next !== undefined && (trouble.length === 0 || areMeaningsRead || isIndexMissing) },
    others: others.slice(0, MAX_OTHERS),
  }
}
