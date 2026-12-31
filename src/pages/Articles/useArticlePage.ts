import type { LineResult } from '../Sentence/SentenceTyper'
import { useReadAloud } from '../Sentence/useReadAloud'
import type { Article, Outcome, Results } from './article'
import {
  createProgress,
  editArticle,
  findUntyped,
  getStudy,
  isStarted,
  loadArticle,
  moveStudy,
  moveTo,
  placeAt,
  startOver,
  toResults,
  touch,
  withSections,
} from './article'
import type { ArticleLocationState, ArticleNotice } from './articleState'
import { articleNoticeAtom } from './articleState'
import type { CleanLine } from './cleanText'
import { createPastedArticle } from './pasteArticle'
import { savePasteDraft } from './pasteDraft'
import { pickBlanks } from './pickBlanks'
import { finishRound, recordFinishedArticle } from './rounds'
import { moveDictionary } from './study/dictionary'
import { saveOwnText } from './study/editText'
import type { Opened } from './study/paste'
import { countLearnable, createStudy, findNextToLearn, getUnitAt, goOn as goOnStudy, readAgain } from './study/study'
import { useArticleSaving } from './useArticleSaving'
import { useArticleInvite } from '@/components/Donation'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useLatestState } from '@/hooks/useLatestState'
import { useLeaveArticle } from '@/hooks/useLeaveArticle'
import { ARTICLE_MODES, articleConfigAtom } from '@/store/articleAtom'
import { studyConfigAtom } from '@/store/studyAtom'
import { getArticleUrl } from '@/utils/articleUrl'
import type { IArticleProgress } from '@/utils/db/articles'
import {
  createRoundId,
  readProgress,
  readRound,
  readSavedProgress,
  saveArticleRecord,
  savePastedArticle,
  saveProgress,
} from '@/utils/db/articles'
import type { SentenceMode } from '@/utils/db/sentences'
import { useAtom, useSetAtom } from 'jotai'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'

type Round = { progress: IArticleProgress; results: Results }
/** Some sentences after the end of a round. They change nothing about the place in the article. */
type Exercise = { round: string; mode: SentenceMode; indexes: number[]; kind: 'untyped' | 'missed'; results: Results }

const NO_RESULTS: Results = new Map()

/** What the records keep of a typed sentence. */
export type TypedLine = Omit<LineResult, 'words'>

type ArticlePageOptions = {
  id: string
  /** Whether the article cannot be typed here. */
  isBlocked?: boolean
  onEditAgain?: (article: Article) => void
  /** For an article of the user, when another page is next: its words, or the text to read. */
  onReload?: () => void
}

/** One article, from its text to its results. Another article needs a new key. */
export function useArticlePage({ id, isBlocked = false, onEditAgain, onReload = () => undefined }: ArticlePageOptions) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { isFromList, outcome: shownOutcome } = (location.state as ArticleLocationState | null) ?? {}
  const leave = useLeaveArticle()
  const { hasFailed: hasSaveFailed, retry: saveAgain } = useArticleSaving()
  const [hasAskedForVoice, setHasAskedForVoice] = useState(false)
  const [config, setConfig] = useAtom(articleConfigAtom)
  const setStudyConfig = useSetAtom(studyConfigAtom)
  const [message, setMessage] = useAtom(articleNoticeAtom)
  const showNotice = (notice: ArticleNotice, articleId = id) => setMessage({ id: articleId, notice })

  const [article, setArticle] = useState<Article>()
  const language = article?.library?.chapterText?.language ?? 'en'
  const readAloud = useReadAloud(language)
  // One key can end a sentence and begin the next one, so both have to see the latest results.
  const [round, setRound, roundRef] = useLatestState<Round>()
  const [exercise, setExercise, exerciseRef] = useLatestState<Exercise>()
  /** The sentences that were left out, when the round goes on with only them. */
  const [rest, setRest] = useState<number[]>()
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed' | 'missing'>('loading')
  /** The sentence on show, by its place in the article. */
  const [index, setIndex] = useState(0)
  /** The results for the page of results, which can be of a round that is over. */
  const [shown, setShown] = useState<{ round: string; results: Results }>()
  /** The round that has ended in this visit. A refresh of its results is no reason to invite. */
  const [endedRound, setEndedRound] = useState<string>()
  /** Counts the changes of the text, each of which starts the practice anew. */
  const [editCount, setEditCount] = useState(0)
  const goToRef = useRef<(index: number) => void>()

  /** Stays at this article, in the same place of the history. */
  const show = (state: Pick<ArticleLocationState, 'outcome'>) =>
    navigate(getArticleUrl(id), { replace: true, state: { isFromList, ...state } })

  const study = round?.progress.study
  // The results of an own article are there whenever it is opened after its end.
  const outcome: Outcome | undefined =
    shownOutcome ??
    (study?.step === 'end'
      ? { mode: 'copy', kind: 'read', ...study.end, round: study.end?.round ?? round?.progress.round ?? '' }
      : undefined)
  /** Where the typing stops, because the words of the section after it are not learned yet. */
  const stop = exercise || rest || !article || study?.step !== 'text' ? undefined : findNextToLearn(study, article.lines)

  const getMode = ({ library }: Article, { mode = config.mode }: IArticleProgress): SentenceMode =>
    !ARTICLE_MODES.includes(mode) || (mode === 'translation' && !library) ? 'copy' : mode

  const endRound = (article: Article, { progress, results }: Round, mode: SentenceMode) => {
    const end = finishRound(article, progress, results, mode)
    const isOver = end.progress.round !== progress.round
    if (isOver) recordFinishedArticle(article)
    saveProgress(end.progress)
    setRest(undefined)
    setRound({ progress: end.progress, results: isOver ? NO_RESULTS : results })
    setShown({ round: progress.round, results })
    setEndedRound(progress.round)
    show({ outcome: end.progress.study?.step === 'end' ? undefined : end.outcome })
  }

  const load = async (isCurrent: () => boolean) => {
    setStatus('loading')
    try {
      const [text, saved] = await Promise.all([loadArticle(id), readProgress(id)])
      if (!isCurrent()) return
      if (!text) return setStatus('missing')
      const before = saved ?? createProgress(text)
      const study = getStudy(text, before)
      const article = withSections(text, study)
      const old = study ? { ...before, study } : before
      const results = toResults(article, await readRound(id, old.round))
      if (!isCurrent()) return
      const place = article.lines.findIndex((line) => line.id === old.line)
      const progress = { ...old, ...placeAt(article, results, Math.max(0, place)) }
      setArticle(article)
      setRound({ progress, results })
      setIndex(progress.index)
      setStatus('ready')
      // The page was closed after the last letter, but before the results.
      const last = Array.from(results.values()).pop()
      if (last && !shownOutcome && study?.step !== 'end' && findUntyped(article, results).length === 0)
        endRound(article, { progress, results }, last.mode)
    } catch (error) {
      console.error('加载文章时出错：', error)
      if (isCurrent()) setStatus('failed')
    }
  }
  const loadRef = useRef(load)
  loadRef.current = load
  const [tryCount, setTryCount] = useState(0)
  useEffect(() => {
    let isCurrent = true
    loadRef.current(() => isCurrent)
    return () => {
      isCurrent = false
    }
  }, [id, tryCount])

  // After a refresh, the results are only in the database.
  const missingRound = outcome && shown?.round !== outcome.round ? outcome.round : undefined
  useEffect(() => {
    if (!missingRound || !article) return
    let isCurrent = true
    readRound(id, missingRound).then((records) => isCurrent && setShown({ round: missingRound, results: toResults(article, records) }))
    return () => {
      isCurrent = false
    }
  }, [missingRound, article, id])

  const libraryName = article?.library && (i18n.language === 'en' ? article.library.title : article.library.titleZh)
  useDocumentTitle(libraryName ?? t('sentence.switch.articles'))

  const isTyping = status === 'ready' && !!article && !!round && (!outcome || !!exercise) && !isBlocked
  const isResult = !!outcome && !exercise
  const isJustFinished = isResult && outcome.kind === 'finished' && outcome.round === endedRound && shown?.round === endedRound
  useArticleInvite(isJustFinished && article ? { article, results: shown.results } : undefined)
  // A sentence of a page that is gone is not read.
  const stopRef = useRef(readAloud.stop)
  stopRef.current = readAloud.stop
  useEffect(() => {
    if (!isTyping) stopRef.current()
  }, [isTyping])
  useEffect(() => () => stopRef.current(), [])

  const openArticle = (id: string) => {
    showNotice({ kind: 'resumed' }, id)
    navigate(getArticleUrl(id), { replace: true, state: { isFromList } })
  }
  const restart = (mode?: SentenceMode) => {
    if (!article || !round) return
    const over = startOver(article, round.progress, mode)
    const progress = over.study ? { ...over, study: readAgain(over.study, 'type') } : over
    setRest(undefined)
    saveProgress(progress)
    setRound({ progress, results: NO_RESULTS })
    setIndex(0)
    if (outcome) show({})
    // Another tab can have finished the article since. With a lower count, this round would look like an old one.
    readSavedProgress(id).then((saved) => {
      const latest = roundRef.current
      if (!saved || latest?.progress.round !== progress.round || saved.finishCount <= latest.progress.finishCount) return
      const { finishCount, scores, phoneScores, missed } = saved
      const usedAt = Math.max(latest.progress.usedAt, saved.usedAt)
      const corrected = touch({ ...latest.progress, finishCount, scores, ...(phoneScores && { phoneScores }), missed, usedAt })
      saveProgress(corrected)
      setRound({ ...latest, progress: corrected })
    })
  }

  const onEnterLine = (next: number) => {
    if (next !== index) setMessage(undefined)
    setIndex(next)
    const round = roundRef.current
    if (exerciseRef.current || !article || !round) return
    const progress = touch(moveTo(article, round.progress, round.results, next))
    saveProgress(progress)
    setRound({ ...round, progress })
  }
  const onLineTyped = (at: number, mode: SentenceMode, result: TypedLine) => {
    const round = roundRef.current
    const exercise = exerciseRef.current
    if (!article || !round) return
    // The first sentence of this visit is no place to go on from.
    setMessage(undefined)
    const line = article.lines[at].id
    const withResult = (results: Results) => new Map(results).set(line, { ...result, mode })
    if (exercise) {
      saveArticleRecord({ article: id, round: exercise.round, line, mode, ...result })
      return setExercise({ ...exercise, results: withResult(exercise.results) })
    }
    const results = withResult(round.results)
    // The page can be closed before the space after the sentence.
    const next = Math.min(at + 1, article.lines.length - 1)
    const progress = touch(
      // The words of the next section come first.
      at + 1 === stop ? { ...round.progress, ...placeAt(article, results, next) } : moveTo(article, round.progress, results, next),
    )
    saveArticleRecord({ article: id, round: progress.round, line, mode, ...result }, progress)
    setRound({ progress, results })
  }
  const onFinish = (mode: SentenceMode) => {
    const round = roundRef.current
    const exercise = exerciseRef.current
    if (!article || !round) return
    readAloud.stopSentence()
    const { study } = round.progress
    if (stop !== undefined && study) {
      const place = placeAt(article, round.results, stop)
      saveProgress(touch({ ...round.progress, ...place, study: goOnStudy(study, article.lines) }))
      return onReload()
    }
    if (!exercise) return endRound(article, round, mode)
    setShown(exercise)
    setExercise(undefined)
    show({ outcome: { round: exercise.round, mode, kind: 'exercise' } })
  }

  /** Opens a text as an article, or the one that has the same text already. */
  const start = (name: string, lines: CleanLine[], isCode = false, sameId?: string) => {
    savePasteDraft(undefined)
    const next = sameId ?? createPastedArticle(name, lines, isCode ? undefined : createStudy())
    if (sameId !== undefined) showNotice({ kind: 'pastedBefore' }, sameId)
    if (next !== id) navigate(getArticleUrl(next), { replace: true, state: { isFromList } })
  }

  /** Goes to the text that was pasted over this one. It can be this one. */
  const openText = (opened: Opened) => {
    if (opened.id === id && !opened.way) return showNotice({ kind: 'pastedBefore' })
    navigate(getArticleUrl(opened.id), { replace: true, state: { isFromList, way: opened.way } })
  }

  /** Changes the text of an article that the user has pasted. */
  const saveEdit = (name: string, lines: CleanLine[]) => {
    if (!article?.text || !round) return
    if (round.progress.study?.words.length || round.progress.study?.marks) {
      void saveOwnText(article, name, lines).then(onReload)
      return
    }
    const next = editArticle({ ...article, text: article.text }, lines, name)
    const { study } = { ...round.progress, ...moveStudy(round.progress, article, next) }
    const edited = withSections(next, study)
    const ids = new Set(edited.lines.map(({ id }) => id))
    const results: Results = new Map(Array.from(round.results).filter(([line]) => ids.has(line)))
    const same = edited.lines.findIndex(({ id }) => id === round.progress.line)
    const place = same < 0 ? Math.min(round.progress.index, edited.lines.length - 1) : same
    const progress = touch(moveTo(edited, { ...round.progress, ...(study && { study }) }, results, place))
    savePastedArticle(edited.text, edited.lines, progress)
    if (progress.study && round.progress.study)
      moveDictionary(progress.study, edited.text.name, edited.lines, round.progress.study.words).catch((error) =>
        console.error('更新文章的词典时出错：', error),
      )
    setArticle(edited)
    setRound({ progress, results })
    setIndex(progress.index)
    setEditCount((count) => count + 1)
    if (rest) setRest(findUntyped(edited, results))
    const last = Array.from(results.values()).pop()
    if (last && findUntyped(edited, results).length === 0) endRound(edited, { progress, results }, last.mode)
    else show({})
  }

  const setMode = (mode: SentenceMode) => {
    setConfig((old) => ({ ...old, mode }))
    if (!round) return
    const progress = { ...round.progress, mode: undefined }
    saveProgress(progress)
    setRound({ ...round, progress })
  }

  const mode = article && round && (exercise?.mode ?? getMode(article, round.progress))
  const isLoading = status !== 'failed' && (status === 'loading' || !article || !round || !mode)
  const missedWords = round?.progress.missed
  const getBlanks = (at: number) => {
    if (!article) return []
    const { id, text } = article.lines[at]
    const missed = exercise?.kind === 'missed' ? shown?.results.get(id)?.mistakes.map(({ word }) => word.toLowerCase()) : missedWords
    return pickBlanks(text, missed ?? [], article.library?.chapterText?.words, language !== 'en')
  }
  const allIndexes = useMemo(() => article?.lines.map((_, index) => index) ?? [], [article])

  const notice = message?.id === id && status === 'ready' ? message.notice : undefined
  const shownNotice = notice && round && describe(notice, round.progress)

  function describe(
    notice: ArticleNotice,
    progress: IArticleProgress,
  ): { text: string; actions: { name: string; onClick: () => void }[] } | undefined {
    const place = { number: progress.index + 1 }
    const startOver = { name: t(article?.text ? 'study.list.restart' : 'article.restart'), onClick: () => restart() }
    switch (notice.kind) {
      case 'resumed':
        return isStarted(progress) && isTyping ? { text: t('article.notice.resumed', place), actions: [startOver] } : undefined
      case 'pastedBefore':
        return isStarted(progress) && isTyping
          ? { text: t('article.notice.pastedBeforeAt', place), actions: [startOver] }
          : { text: t('article.notice.pastedBefore'), actions: [] }
      case 'unsavedEdit':
        return {
          text: t('article.notice.unsavedEdit'),
          actions: [
            {
              name: t('article.notice.editAgain'),
              onClick: () => article && onEditAgain?.(article),
            },
          ],
        }
    }
  }

  /** Types what is left of a round that has ended too early. */
  const typeRest = () => {
    if (!article || !round) return
    const untyped = findUntyped(article, round.results)
    const { study } = round.progress
    if (study && untyped.length > 0) {
      const progress = touch(
        moveTo(article, { ...round.progress, study: { ...study, step: 'text', view: 'type' } }, round.results, untyped[0]),
      )
      saveProgress(progress)
      setRound({ ...round, progress })
      setIndex(progress.index)
    } else setIndex(round.progress.index)
    setRest(untyped)
    show({})
  }
  const startExercise = (indexes: number[], kind: Exercise['kind']) => {
    if (!outcome) return
    setIndex(indexes[0])
    setExercise({ round: createRoundId(), mode: kind === 'missed' ? 'cloze' : outcome.mode, indexes, kind, results: NO_RESULTS })
  }

  /** What to type now. Other texts, or another way to type, are another practice. */
  const practice = article &&
    round &&
    mode && {
      // The words of an edited article are others, also when it has as many sentences as before.
      key: `${exercise?.round ?? round.progress.round}/${mode}/${rest ? 'rest' : `all/${stop}`}/${editCount}`,
      article,
      indexes: exercise?.indexes ?? rest ?? (stop === undefined ? allIndexes : allIndexes.slice(0, stop)),
      startIndex: exercise ? exercise.indexes[0] : round.progress.index,
      mode,
      round: exercise?.round ?? round.progress.round,
      results: exercise?.results ?? round.results,
      getBlanks,
      label: exercise?.kind === 'missed' ? t('article.exercise.missed') : exercise || rest ? t('article.exercise.untyped') : undefined,
      nextText:
        stop !== undefined && study
          ? t('study.reading.nextWords', {
              count: countLearnable({ ...study, unit: getUnitAt(study, article.lines, stop - 1) }, article.lines),
            })
          : undefined,
      readAloud,
      goToRef,
      onEnterLine,
      onLineTyped: (index: number, result: TypedLine) => onLineTyped(index, mode, result),
      onFinish: () => onFinish(mode),
    }

  return {
    article,
    language,
    status,
    reload: () => setTryCount((count) => count + 1),
    round,
    index,
    /** Whether the whole article is typed, and not only some of its sentences. */
    isWhole: !exercise && !rest,
    isExercise: !!exercise,
    mode,
    setMode,
    hints: article?.library ? ARTICLE_MODES : ARTICLE_MODES.filter((mode) => mode !== 'translation'),
    isTyping,
    isLoading,
    practice,
    outcome: isResult ? outcome : undefined,
    /** Missing while they are read, after a refresh. */
    results: missingRound ? undefined : (shown?.results ?? NO_RESULTS),
    readAloud,
    voiceNotice: {
      isAsked: hasAskedForVoice,
      onClose: () => setHasAskedForVoice(false),
      onLeaveDictation: () => setMode(article?.library ? 'translation' : 'copy'),
    },
    listen: () => {
      setHasAskedForVoice(true)
      readAloud.readCurrent()
    },
    goTo: (index: number) => {
      const round = roundRef.current
      if (stop === undefined || index < stop || !article || !round) return goToRef.current?.(index)
      const progress = touch(moveTo(article, round.progress, round.results, index))
      saveProgress(progress)
      setRound({ ...round, progress })
      setIndex(progress.index)
    },
    /** The same text to read, from the sentence on show. */
    read: () => {
      const round = roundRef.current
      if (!article || !round?.progress.study) return
      const { study } = round.progress
      setStudyConfig((old) => ({ ...old, view: 'read' }))
      saveProgress(touch({ ...round.progress, study: { ...study, view: 'read', seen: article.lines[index].id } }))
      onReload()
    },
    /** After other changes of its progress. */
    reopen: () => {
      if (shownOutcome) show({})
      onReload()
    },
    leave,
    openArticle,
    restart,
    typeRest,
    startExercise,
    start,
    openText,
    saveEdit,
    showNotice,
    hideNotice: () => setMessage(undefined),
    notice: shownNotice && {
      ...shownNotice,
      key: `${message?.id}/${notice?.kind}`,
      onHide: () => setMessage((old) => (old === message ? undefined : old)),
    },
    hasSaveFailed,
    saveAgain,
  }
}
