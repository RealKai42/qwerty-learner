import SaveFailed from '../../Sentence/components/SaveFailed'
import VoiceNotice from '../../Sentence/components/VoiceNotice'
import { TextLanguageProvider } from '../../Sentence/textLanguage'
import type { OwnArticleActions } from '../study/components/ArticleEntry'
import { openPastedText } from '../study/paste'
import { useArticlePage } from '../useArticlePage'
import type { ArticleResultsProps } from '../useArticleResults'
import { usePaste } from '../usePaste'
import ArticleHeader from './ArticleHeader'
import ArticlePractice from './ArticlePractice'
import ArticleResults, { OwnArticleResults } from './ArticleResults'
import Notice from './Notice'
import type { PasteSession } from './PasteDialog'
import PasteDialog, { createEditSession, createPasteSession } from './PasteDialog'
import PageContent from '@/components/PageContent'
import { PageLoading, ShellNotices } from '@/components/PageShell'
import { Button } from '@/components/ui/button'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import { useNeedsKeyboard } from '@/hooks/useNeedsKeyboard'
import SaveFailureNotice from '@/pages/Typing/components/SaveFailureNotice'
import KeyboardNotice from '@/pages/Typing/components/WordPanel/components/KeyboardNotice'
import type { IArticleProgress } from '@/utils/db/articles'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'

type ArticlePageProps = {
  id: string
  /** For an article that the user has pasted. */
  own?: OwnArticleActions
}

/** One article on a computer: the typing, its results, and the editor of a pasted one. Another article needs a new key. */
export default function ArticlePage({ id, own }: ArticlePageProps) {
  const { t } = useTranslation()
  const needsKeyboard = useNeedsKeyboard()
  const [session, setSession] = useState<PasteSession>()
  const page = useArticlePage({
    id,
    isBlocked: needsKeyboard,
    onEditAgain: (article) => setSession(createEditSession(article)),
    onReload: own?.onReload,
  })
  const { article, status, round, mode, isTyping, practice, outcome, results, readAloud, leave, notice } = page
  const isOwnText = !!article?.text && isTyping && !page.isExercise
  useLeaveOnEscape(() => leave())

  // Over the article, so that Esc leads back to the same sentence.
  const openText = async (text: string) => {
    const opened = await openPastedText(text)
    if (!opened) return false
    readAloud.stop()
    page.openText(opened)
    return true
  }
  usePaste(async (text) => {
    if (await openText(text)) return
    readAloud.stop()
    setSession(createPasteSession(text))
  })

  if (status === 'missing') return <Navigate to="/articles" replace />

  return (
    <TextLanguageProvider value={page.language}>
      <ArticleHeader
        article={article}
        onLeave={leave}
        part={round && isTyping && page.isWhole ? { results: round.results, index: page.index, onChange: page.goTo } : undefined}
        view={isOwnText ? { value: 'type', onChange: page.read } : undefined}
        hint={mode && isTyping && !page.isExercise ? { hints: page.hints, value: mode, onChange: page.setMode } : undefined}
        onWords={isOwnText && own && round ? () => own.onWords(round.progress) : undefined}
        onEdit={
          isOwnText
            ? () => {
                readAloud.stop()
                page.hideNotice()
                setSession(createEditSession(article))
              }
            : undefined
        }
        listen={outcome ? undefined : { isDisabled: !isTyping, onClick: page.listen }}
      />
      <ShellNotices>
        {page.hasSaveFailed && <SaveFailed text={t('article.saveFailed')} onRetry={page.saveAgain} />}
        {isTyping && mode && (
          <VoiceNotice isDictation={mode === 'dictation'} way={article?.library ? 'translation' : 'copy'} {...page.voiceNotice} />
        )}
      </ShellNotices>
      {!page.hasSaveFailed && <SaveFailureNotice />}
      {/* The sentences above the current one are small and at the left, so this corner is free. */}
      {notice && <Notice {...notice} key={notice.key} className="right-4 left-auto max-w-96 translate-x-0" />}
      <PageContent className="flex min-h-0 w-full flex-1 flex-col items-center" isReady={!page.isLoading}>
        {status === 'failed' ? (
          <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-2 pb-16 text-center">
            <p className="text-lg font-medium text-secondary-foreground">{t('article.loadFailed')}</p>
            <p className="text-sm text-muted-foreground">{t('practice.loadFailedDetail')}</p>
            <div className="mt-2 flex gap-2">
              <Button type="button" onClick={page.reload}>
                {t('common.retry')}
              </Button>
              <Button type="button" variant="outline" onClick={() => leave()}>
                {t('article.back')}
              </Button>
            </div>
          </div>
        ) : page.isLoading || !article || !practice ? (
          <PageLoading />
        ) : outcome ? (
          !results ? (
            <PageLoading />
          ) : (
            <Results
              key={outcome.round}
              article={article}
              outcome={outcome}
              results={results}
              onOpen={page.openArticle}
              onLeave={leave}
              onRestart={page.restart}
              onGoOn={page.typeRest}
              onExercise={page.startExercise}
              progress={round?.progress}
              onReopen={page.reopen}
            />
          )
        ) : needsKeyboard ? (
          <div className="flex flex-1 items-center">
            <KeyboardNotice />
          </div>
        ) : (
          <ArticlePractice {...practice} key={practice.key} />
        )}
      </PageContent>
      <PasteDialog
        session={session}
        onClose={(isChanged) => {
          setSession(undefined)
          if (isChanged) page.showNotice({ kind: 'unsavedEdit' })
        }}
        onDone={({ name, lines, isCode }, sameId) => {
          setSession(undefined)
          if (session?.article) page.saveEdit(name, lines)
          else page.start(name, lines, isCode, sameId)
        }}
      />
    </TextLanguageProvider>
  )
}

type ResultsProps = ArticleResultsProps & { progress?: IArticleProgress; onReopen: () => void }

function Results({ progress, onReopen, ...props }: ResultsProps) {
  const { article, outcome } = props
  if (article.text && progress?.study && outcome.kind !== 'open')
    return <OwnArticleResults {...props} article={{ ...article, text: article.text }} progress={progress} onReopen={onReopen} />
  return <ArticleResults {...props} />
}
