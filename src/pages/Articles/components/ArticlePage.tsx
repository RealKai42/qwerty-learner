import type { LineResult } from '../../Sentence/SentenceTyper'
import HintSwitcher from '../../Sentence/components/HintSwitcher'
import ReadAloudButton from '../../Sentence/components/ReadAloudButton'
import SaveFailed from '../../Sentence/components/SaveFailed'
import SentenceSetting from '../../Sentence/components/SentenceSetting'
import VoiceNotice from '../../Sentence/components/VoiceNotice'
import { useReadAloud } from '../../Sentence/useReadAloud'
import type { Article, Results } from '../article'
import {
  createProgress,
  editArticle,
  findUntyped,
  isStarted,
  loadArticle,
  pickBlanks,
  placeAt,
  startOver,
  toResults,
  touch,
} from '../article'
import type { ArticleLocationState, ArticleNotice } from '../articleState'
import { MIN_PASTED_WORDS, articleNoticeAtom, getArticleUrl, readTextDraft, saveTextDraft } from '../articleState'
import type { CleanLine, Removed } from '../cleanText'
import { cleanText, countWords } from '../cleanText'
import { pasteArticle } from '../pasteArticle'
import { finishRound } from '../rounds'
import { useArticleSaving } from '../useArticleSaving'
import { usePaste } from '../usePaste'
import { ArticleNameButton, PartButton } from './ArticleButtons'
import ArticleEditor, { readEditDraft, saveEditDraft } from './ArticleEditor'
import ArticlePractice from './ArticlePractice'
import ArticleResults from './ArticleResults'
import Notice from './Notice'
import { useArticleInvite } from '@/components/Donation'
import Header from '@/components/Header'
import Layout from '@/components/Layout'
import PageContent from '@/components/PageContent'
import { PageLoading } from '@/components/PageShell'
import PracticeSidebar from '@/components/PracticeSidebar'
import { SettingSwitch } from '@/components/ui/setting-row'
import { OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useLatestState } from '@/hooks/useLatestState'
import { useLeaveArticle } from '@/hooks/useLeaveArticle'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import { useNeedsKeyboard } from '@/hooks/useNeedsKeyboard'
import BrandMenu from '@/pages/Typing/components/BrandMenu'
import MoreMenu from '@/pages/Typing/components/MoreMenu'
import SaveFailureNotice from '@/pages/Typing/components/SaveFailureNotice'
import KeyboardNotice from '@/pages/Typing/components/WordPanel/components/KeyboardNotice'
import { ARTICLE_MODES, articleConfigAtom } from '@/store/articleAtom'
import type { IArticleProgress } from '@/utils/db/articles'
import {
  createRoundId,
  deletePastedArticle,
  readProgress,
  readRound,
  readSavedProgress,
  saveArticleRecord,
  savePastedArticle,
  saveProgress,
} from '@/utils/db/articles'
import type { SentenceMode } from '@/utils/db/sentences'
import { useAtom } from 'jotai'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'

type Round = { progress: IArticleProgress; results: Results }
/** Some sentences after the end of a round. They change nothing about the place in the article. */
type Exercise = { round: string; mode: SentenceMode; indexes: number[]; kind: 'untyped' | 'missed'; results: Results }

/** In the order of the message. */
const REMOVED_KINDS: Removed[] = ['chinese', 'links', 'times', 'bullets', 'footnotes', 'emoji', 'symbols']

const NO_RESULTS: Results = new Map()

/** One article: the typing, its results, and the editor of a pasted one. Another article needs a new key. */
export default function ArticlePage({ id }: { id: string }) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { isFromList, isEditing, outcome } = (location.state as ArticleLocationState | null) ?? {}
  const leave = useLeaveArticle()
  const { hasFailed: hasSaveFailed, retry: saveAgain } = useArticleSaving()
  const needsKeyboard = useNeedsKeyboard()
  const readAloud = useReadAloud()
  const [hasAskedForVoice, setHasAskedForVoice] = useState(false)
  const [config, setConfig] = useAtom(articleConfigAtom)
  const [message, setMessage] = useAtom(articleNoticeAtom)
  const showNotice = (notice: ArticleNotice, articleId = id) => setMessage({ id: articleId, notice })

  const [article, setArticle] = useState<Article>()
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
  const goToRef = useRef<(index: number) => void>()

  /** Stays at this article, in the same place of the history. */
  const show = (state: Pick<ArticleLocationState, 'isEditing' | 'outcome'>) =>
    navigate(getArticleUrl(id), { replace: true, state: { isFromList, ...state } })

  const getMode = ({ library }: Article, { mode = config.mode }: IArticleProgress): SentenceMode =>
    !ARTICLE_MODES.includes(mode) || (mode === 'translation' && !library) ? 'copy' : mode

  const endRound = (article: Article, { progress, results }: Round, mode: SentenceMode) => {
    const end = finishRound(article, progress, results, mode)
    const isOver = end.progress.round !== progress.round
    saveProgress(end.progress)
    setRest(undefined)
    setRound({ progress: end.progress, results: isOver ? NO_RESULTS : results })
    setShown({ round: progress.round, results })
    setEndedRound(progress.round)
    show({ outcome: end.outcome })
  }

  const load = async (isCurrent: () => boolean) => {
    setStatus('loading')
    try {
      const [article, saved] = await Promise.all([loadArticle(id), readProgress(id)])
      if (!isCurrent()) return
      if (!article) return setStatus('missing')
      const old = saved ?? createProgress(article)
      const results = toResults(article, await readRound(id, old.round))
      if (!isCurrent()) return
      const place = article.lines.findIndex((line) => line.id === old.line)
      const progress = { ...old, ...placeAt(article, results, Math.max(0, place)) }
      setArticle(article)
      setRound({ progress, results })
      setIndex(progress.index)
      setStatus('ready')
      // The browser went back from the editor.
      const draft = isEditing ? undefined : readEditDraft(id)
      if (draft) {
        saveEditDraft(undefined)
        showNotice({ kind: 'unsavedEdit', text: draft })
      }
      // The page was closed after the last letter, but before the results.
      const last = Array.from(results.values()).pop()
      if (last && !outcome && findUntyped(article, results).length === 0) endRound(article, { progress, results }, last.mode)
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

  const name =
    article && (article.library ? (i18n.language === 'en' ? article.library.title : article.library.titleZh) : article.text?.name)
  useDocumentTitle(name ?? t('sentence.switch.articles'))

  const isTyping = status === 'ready' && !!article && !!round && !isEditing && (!outcome || !!exercise) && !needsKeyboard
  const isResult = !!outcome && !exercise && !isEditing
  const isJustFinished = isResult && outcome.kind === 'finished' && outcome.round === endedRound && shown?.round === endedRound
  useArticleInvite(isJustFinished && article ? { article, results: shown.results } : undefined)
  // The editor has an Esc of its own.
  useLeaveOnEscape(() => !isEditing && leave())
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
    const progress = startOver(article, round.progress, mode)
    setRest(undefined)
    saveProgress(progress)
    setRound({ progress, results: NO_RESULTS })
    setIndex(0)
    if (outcome) show({})
    // Another tab can have finished the article since. With a lower count, this round would look like an old one.
    readSavedProgress(id).then((saved) => {
      const latest = roundRef.current
      if (!saved || latest?.progress.round !== progress.round || saved.finishCount <= latest.progress.finishCount) return
      const { finishCount, scores, missed } = saved
      const usedAt = Math.max(latest.progress.usedAt, saved.usedAt)
      const corrected = touch({ ...latest.progress, finishCount, scores, missed, usedAt })
      saveProgress(corrected)
      setRound({ ...latest, progress: corrected })
    })
  }

  usePaste(async (text) => {
    if (isEditing) return
    const { lines } = cleanText(text)
    if (lines.length === 0) return showNotice({ kind: 'nothing' })
    if (countWords(lines) < MIN_PASTED_WORDS) {
      saveTextDraft([readTextDraft(), text].filter(Boolean).join('\n'))
      return leave()
    }
    readAloud.stop()
    const pasted = await pasteArticle(text, isTyping && !exercise ? id : undefined)
    if (!pasted) return
    showNotice(pasted.notice, pasted.id)
    if (pasted.id !== id) navigate(getArticleUrl(pasted.id), { replace: true, state: { isFromList } })
  })

  const onEnterLine = (next: number) => {
    if (next !== index) setMessage(undefined)
    setIndex(next)
    const round = roundRef.current
    if (exerciseRef.current || !article || !round) return
    const progress = touch({ ...round.progress, ...placeAt(article, round.results, next) })
    saveProgress(progress)
    setRound({ ...round, progress })
  }
  const onLineTyped = (at: number, mode: SentenceMode, { keys, ...result }: Omit<LineResult, 'words'>) => {
    const round = roundRef.current
    const exercise = exerciseRef.current
    if (!article || !round) return
    const line = article.lines[at].id
    const withResult = (results: Results) => new Map(results).set(line, { ...result, mode })
    if (exercise) {
      saveArticleRecord({ article: id, round: exercise.round, line, mode, ...result, keys })
      return setExercise({ ...exercise, results: withResult(exercise.results) })
    }
    const results = withResult(round.results)
    // The page can be closed before the space after the sentence.
    const next = Math.min(at + 1, article.lines.length - 1)
    const progress = touch({ ...round.progress, ...placeAt(article, results, next) })
    saveArticleRecord({ article: id, round: progress.round, line, mode, ...result, keys }, progress)
    setRound({ progress, results })
  }
  const onFinish = (mode: SentenceMode) => {
    const round = roundRef.current
    const exercise = exerciseRef.current
    if (!article || !round) return
    readAloud.stopSentence()
    if (!exercise) return endRound(article, round, mode)
    setShown(exercise)
    setExercise(undefined)
    show({ outcome: { round: exercise.round, mode, kind: 'exercise' } })
  }

  const saveEdit = (lines: CleanLine[]) => {
    if (!article?.text || !round) return
    const edited = editArticle({ ...article, text: article.text }, lines)
    const ids = new Set(edited.lines.map(({ id }) => id))
    const results: Results = new Map(Array.from(round.results).filter(([line]) => ids.has(line)))
    const same = edited.lines.findIndex(({ id }) => id === round.progress.line)
    const place = placeAt(edited, results, same < 0 ? Math.min(round.progress.index, edited.lines.length - 1) : same)
    const progress = touch({ ...round.progress, ...place })
    savePastedArticle(edited.text, edited.lines, progress)
    setArticle(edited)
    setRound({ progress, results })
    setIndex(progress.index)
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
    return pickBlanks(text, missed ?? [])
  }
  const allIndexes = useMemo(() => article?.lines.map((_, index) => index) ?? [], [article])

  const notice = message?.id === id && !isEditing && status === 'ready' ? message.notice : undefined
  const shownNotice = notice && round && describe(notice, round.progress)

  function describe(
    notice: ArticleNotice,
    progress: IArticleProgress,
  ): { text: string; actions: { name: string; onClick: () => void }[] } | undefined {
    const place = { number: progress.index + 1 }
    const startOver = { name: t('article.restart'), onClick: () => restart() }
    switch (notice.kind) {
      case 'resumed':
        return isStarted(progress) && isTyping ? { text: t('article.notice.resumed', place), actions: [startOver] } : undefined
      case 'pastedBefore':
        return isStarted(progress) && isTyping
          ? { text: t('article.notice.pastedBeforeAt', place), actions: [startOver] }
          : { text: t('article.notice.pastedBefore'), actions: [] }
      case 'nothing':
        return { text: t('article.box.nothing'), actions: [] }
      case 'unsavedEdit':
        return {
          text: t('article.notice.unsavedEdit'),
          actions: [
            {
              name: t('article.notice.editAgain'),
              onClick: () => {
                saveEditDraft({ id, text: notice.text })
                show({ isEditing: true })
              },
            },
          ],
        }
      case 'pasted': {
        const removed = REMOVED_KINDS.flatMap((kind) => {
          const total = notice.removed[kind]
          return total ? t(`article.removed.${kind}`, { total }) : []
        })
        const facts = [
          removed.length > 0 && t('article.notice.removed', { list: removed.join(t('article.separator')).replace(/^(?=\d)/, ' ') }),
          notice.isCode && t('article.notice.code'),
          notice.isCut && t('article.notice.cut'),
        ].filter(Boolean)
        return {
          text: facts.length > 0 ? facts.join(' ') : t('article.notice.pasted', { words: notice.wordCount, sentences: notice.lineCount }),
          actions: [
            { name: t('article.editText'), onClick: () => show({ isEditing: true }) },
            {
              name: t('article.notice.discard'),
              onClick: () => {
                deletePastedArticle(id)
                if (notice.from) navigate(getArticleUrl(notice.from), { replace: true, state: { isFromList } })
                else leave()
              },
            },
          ],
        }
      }
    }
  }

  if (status === 'missing' || (isEditing && article?.library)) return <Navigate to="/articles" replace />

  return (
    <Layout>
      <Header renderBrand={(className, content) => <BrandMenu className={className}>{content}</BrandMenu>}>
        <div className="flex min-w-0 items-center">
          {article && <ArticleNameButton article={article} onLeave={leave} />}
          {article && round && isTyping && !exercise && !rest && article.starts.length > 1 && (
            <PartButton article={article} results={round.results} index={index} onChange={(index) => goToRef.current?.(index)} />
          )}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-0.5 lg:gap-1.5">
          {article && mode && isTyping && !exercise && (
            <HintSwitcher
              hints={article.library ? ARTICLE_MODES : ARTICLE_MODES.filter((mode) => mode !== 'translation')}
              value={mode}
              onChange={setMode}
            />
          )}
          {!isResult && !isEditing && (
            <ReadAloudButton
              isDisabled={!isTyping}
              onClick={() => {
                setHasAskedForVoice(true)
                readAloud.readCurrent()
              }}
            />
          )}
          <SentenceSetting label={t('article.settings.title')}>
            <SettingSwitch
              label={t('article.settings.translation')}
              description={t(article?.text ? 'article.settings.noTranslation' : 'article.settings.translationDetail')}
              checked={config.isTranslationShown}
              onChange={(isTranslationShown) => setConfig((old) => ({ ...old, isTranslationShown }))}
            />
          </SentenceSetting>
          <MoreMenu />
        </div>
      </Header>
      {hasSaveFailed ? <SaveFailed text={t('article.saveFailed')} onRetry={saveAgain} /> : <SaveFailureNotice />}
      {isTyping && mode && (
        <VoiceNotice
          isDictation={mode === 'dictation'}
          isAsked={hasAskedForVoice}
          way={article?.library ? 'translation' : 'copy'}
          onClose={() => setHasAskedForVoice(false)}
          onLeaveDictation={() => setMode(article?.library ? 'translation' : 'copy')}
        />
      )}
      <div className="relative flex min-h-0 w-full flex-1 flex-col items-center">
        <PracticeSidebar />
        {shownNotice && (
          <Notice
            key={`${message?.id}/${notice?.kind}`}
            {...shownNotice}
            onHide={() => setMessage((old) => (old === message ? undefined : old))}
          />
        )}
        <PageContent className="flex min-h-0 w-full flex-1 flex-col items-center" isReady={!isLoading}>
          {status === 'failed' ? (
            <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-2 pb-16 text-center">
              <p className="text-lg font-medium text-gray-700 dark:text-gray-200">{t('article.loadFailed')}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t('practice.loadFailedDetail')}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" className={PRIMARY_BUTTON} onClick={() => setTryCount((count) => count + 1)}>
                  {t('common.retry')}
                </button>
                <button type="button" className={OUTLINE_BUTTON} onClick={() => leave()}>
                  {t('article.back')}
                </button>
              </div>
            </div>
          ) : isLoading || !article || !round || !mode ? (
            <PageLoading />
          ) : isEditing ? (
            <ArticleEditor
              article={article}
              onSave={saveEdit}
              onCancel={(text) => {
                if (text !== undefined) showNotice({ kind: 'unsavedEdit', text })
                show({})
              }}
            />
          ) : isResult ? (
            missingRound ? (
              <PageLoading />
            ) : (
              <ArticleResults
                key={outcome.round}
                article={article}
                outcome={outcome}
                results={shown?.results ?? NO_RESULTS}
                onOpen={openArticle}
                onLeave={leave}
                onRestart={restart}
                onGoOn={() => {
                  setRest(findUntyped(article, round.results))
                  setIndex(round.progress.index)
                  show({})
                }}
                onExercise={(indexes, kind) => {
                  setIndex(indexes[0])
                  setExercise({
                    round: createRoundId(),
                    mode: kind === 'missed' ? 'cloze' : outcome.mode,
                    indexes,
                    kind,
                    results: NO_RESULTS,
                  })
                }}
              />
            )
          ) : needsKeyboard ? (
            <div className="flex flex-1 items-center">
              <KeyboardNotice />
            </div>
          ) : (
            <ArticlePractice
              // Another text of the same article has other sentences.
              key={`${exercise?.round ?? round.progress.round}/${mode}/${rest ? 'rest' : article.lines.length}`}
              article={article}
              indexes={exercise?.indexes ?? rest ?? allIndexes}
              startIndex={exercise ? exercise.indexes[0] : round.progress.index}
              mode={mode}
              round={exercise?.round ?? round.progress.round}
              results={exercise?.results ?? round.results}
              getBlanks={getBlanks}
              label={
                exercise?.kind === 'missed' ? t('article.exercise.missed') : exercise || rest ? t('article.exercise.untyped') : undefined
              }
              readAloud={readAloud}
              goToRef={goToRef}
              onEnterLine={onEnterLine}
              onLineTyped={(index, result) => onLineTyped(index, mode, result)}
              onFinish={() => onFinish(mode)}
            />
          )}
        </PageContent>
      </div>
    </Layout>
  )
}
