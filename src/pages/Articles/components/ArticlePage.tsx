import HintSwitcher from '../../Sentence/components/HintSwitcher'
import ReadAloudButton from '../../Sentence/components/ReadAloudButton'
import SaveFailed from '../../Sentence/components/SaveFailed'
import SentenceSetting from '../../Sentence/components/SentenceSetting'
import VoiceNotice from '../../Sentence/components/VoiceNotice'
import { useArticlePage } from '../useArticlePage'
import { usePaste } from '../usePaste'
import { ArticleNameButton, PartButton } from './ArticleButtons'
import ArticlePractice from './ArticlePractice'
import ArticleResults from './ArticleResults'
import Notice from './Notice'
import type { PasteSession } from './PasteDialog'
import PasteDialog, { createEditSession, createPasteSession } from './PasteDialog'
import Header from '@/components/Header'
import Layout from '@/components/Layout'
import PageContent from '@/components/PageContent'
import { PageLoading } from '@/components/PageShell'
import PracticeSidebar from '@/components/PracticeSidebar'
import Tooltip from '@/components/Tooltip'
import { SettingSwitch } from '@/components/ui/setting-row'
import { OUTLINE_BUTTON, PRIMARY_BUTTON, TOOL_BUTTON, TOOL_ICON, TOOL_OFF } from '@/components/ui/styles'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import { useNeedsKeyboard } from '@/hooks/useNeedsKeyboard'
import BrandMenu from '@/pages/Typing/components/BrandMenu'
import MoreMenu from '@/pages/Typing/components/MoreMenu'
import SaveFailureNotice from '@/pages/Typing/components/SaveFailureNotice'
import KeyboardNotice from '@/pages/Typing/components/WordPanel/components/KeyboardNotice'
import { articleConfigAtom } from '@/store/articleAtom'
import { useAtom } from 'jotai'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'
import IconPencil from '~icons/tabler/pencil'

/** One article on a computer: the typing, its results, and the editor of a pasted one. Another article needs a new key. */
export default function ArticlePage({ id }: { id: string }) {
  const { t } = useTranslation()
  const needsKeyboard = useNeedsKeyboard()
  const [session, setSession] = useState<PasteSession>()
  const page = useArticlePage({ id, isBlocked: needsKeyboard, onEditAgain: (article) => setSession(createEditSession(article)) })
  const { article, status, round, mode, isTyping, practice, outcome, results, readAloud, leave, notice } = page
  const [config, setConfig] = useAtom(articleConfigAtom)
  useLeaveOnEscape(() => leave())

  // Over the article, so that Esc leads back to the same sentence.
  usePaste((text) => {
    readAloud.stop()
    setSession(createPasteSession(text))
  })

  if (status === 'missing') return <Navigate to="/articles" replace />

  return (
    <Layout>
      <Header renderBrand={(className, content) => <BrandMenu className={className}>{content}</BrandMenu>}>
        <div className="flex min-w-0 items-center">
          {article && <ArticleNameButton article={article} onLeave={leave} />}
          {article && round && isTyping && page.isWhole && article.starts.length > 1 && (
            <PartButton article={article} results={round.results} index={page.index} onChange={page.goTo} />
          )}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-0.5 lg:gap-1.5">
          {article && mode && isTyping && !page.isExercise && <HintSwitcher hints={page.hints} value={mode} onChange={page.setMode} />}
          {article?.text && isTyping && !page.isExercise && (
            <Tooltip content={t('article.edit.title')} placement="bottom">
              <button
                type="button"
                aria-label={t('article.edit.title')}
                className={`${TOOL_BUTTON} ${TOOL_OFF}`}
                onClick={(e) => {
                  e.currentTarget.blur()
                  readAloud.stop()
                  page.hideNotice()
                  setSession(createEditSession(article))
                }}
              >
                <IconPencil className={TOOL_ICON} />
              </button>
            </Tooltip>
          )}
          {!outcome && <ReadAloudButton isDisabled={!isTyping} onClick={page.listen} />}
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
      {page.hasSaveFailed ? <SaveFailed text={t('article.saveFailed')} onRetry={page.saveAgain} /> : <SaveFailureNotice />}
      {isTyping && mode && (
        <VoiceNotice isDictation={mode === 'dictation'} way={article?.library ? 'translation' : 'copy'} {...page.voiceNotice} />
      )}
      <div className="relative flex min-h-0 w-full flex-1 flex-col items-center">
        <PracticeSidebar />
        {notice && <Notice {...notice} key={notice.key} />}
        <PageContent className="flex min-h-0 w-full flex-1 flex-col items-center" isReady={!page.isLoading}>
          {status === 'failed' ? (
            <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-2 pb-16 text-center">
              <p className="text-lg font-medium text-gray-700 dark:text-gray-200">{t('article.loadFailed')}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t('practice.loadFailedDetail')}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" className={PRIMARY_BUTTON} onClick={page.reload}>
                  {t('common.retry')}
                </button>
                <button type="button" className={OUTLINE_BUTTON} onClick={() => leave()}>
                  {t('article.back')}
                </button>
              </div>
            </div>
          ) : page.isLoading || !article || !practice ? (
            <PageLoading />
          ) : outcome ? (
            !results ? (
              <PageLoading />
            ) : (
              <ArticleResults
                key={outcome.round}
                article={article}
                outcome={outcome}
                results={results}
                onOpen={page.openArticle}
                onLeave={leave}
                onRestart={page.restart}
                onGoOn={page.typeRest}
                onExercise={page.startExercise}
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
      </div>
      <PasteDialog
        session={session}
        onClose={(isChanged) => {
          setSession(undefined)
          if (isChanged) page.showNotice({ kind: 'unsavedEdit' })
        }}
        onDone={({ name, lines }, sameId) => {
          setSession(undefined)
          if (session?.article) page.saveEdit(name, lines)
          else page.start(name, lines, sameId)
        }}
      />
    </Layout>
  )
}
