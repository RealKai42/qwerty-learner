import SaveFailed from '../../../Sentence/components/SaveFailed'
import { loadArticle } from '../../article'
import { saveEditedArticle } from '../../article'
import { articleNoticeAtom } from '../../articleState'
import type { PasteSession } from '../../components/PasteDialog'
import PasteDialog, { createEditSession } from '../../components/PasteDialog'
import { useArticleSaving } from '../../useArticleSaving'
import { openPastedText } from '../paste'
import type { LoadedStudy } from '../useStudy'
import { useStudy } from '../useStudy'
import ChoosePage from './ChoosePage'
import EndPage from './EndPage'
import ReadingPage from './ReadingPage'
import ResultPage from './ResultPage'
import WordsPage from './WordsPage'
import PageFrame, { EmptyMessage } from '@/components/PageFrame'
import { PageLoading } from '@/components/PageShell'
import { Button } from '@/components/ui/button'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import { useStableCallback } from '@/hooks/useStableCallback'
import { showNotice } from '@/store/noticeAtom'
import { getArticleUrl } from '@/utils/articleUrl'
import { readSavedProgress } from '@/utils/db/articles'
import type { IStudy } from '@/utils/db/study'
import { useSetAtom } from 'jotai'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'

type StudyPageProps = {
  loaded: LoadedStudy
  /** Whether the user has come to change the words of an article that is begun. */
  isChanging: boolean
  onReload: () => void
  onLeave: () => void
}

/** An article whose new words are learned before it is read: one step at a time. */
export default function StudyPage({ loaded, isChanging, onReload, onLeave }: StudyPageProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { state } = useLocation()
  const page = useStudy(loaded)
  const { article, study, words, rows, sections } = page
  const { hasFailed: hasSaveFailed, retry: saveAgain } = useArticleSaving()
  const setNotice = useSetAtom(articleNoticeAtom)
  const [session, setSession] = useState<PasteSession>()
  useLeaveOnEscape(onLeave)

  const save = (next: IStudy) => {
    page.save(next)
    if (next.step === 'typing') onReload()
  }

  // Another tab can have gone on with the article, or changed it.
  const readAgain = useStableCallback(async () => {
    if (document.visibilityState !== 'visible') return
    // What the user has changed about the words is not saved yet.
    if (isChanging) return (await page.catchUp()) ? undefined : onReload()
    const saved = await readSavedProgress(article.id)
    if (saved && saved.usedAt > page.getUsedAt()) onReload()
  })
  useEffect(() => {
    document.addEventListener('visibilitychange', readAgain)
    return () => document.removeEventListener('visibilitychange', readAgain)
  }, [readAgain])

  const openText = async (text: string) => {
    const opened = await openPastedText(text)
    if (!opened) return showNotice(t('article.paste.noEnglish'))
    if (opened.id === article.id) return
    if (opened.isOld) setNotice({ id: opened.id, notice: { kind: 'pastedBefore' } })
    navigate(getArticleUrl(opened.id), { replace: true, state: { ...state, way: opened.way } })
  }

  const failed = hasSaveFailed && <SaveFailed text={t('article.saveFailed')} onRetry={saveAgain} />

  // The page that types the sentences is on its way.
  if (study.step === 'typing') return <PageLoading />

  if (study.step === 'new' || isChanging) {
    if (page.isIndexMissing || !words || rows === undefined || page.isWaiting)
      return (
        <PageFrame title={article.text.name} tabTitle={t('sentence.switch.articles')} onClose={onLeave} closeText={t('article.back')}>
          {page.isIndexMissing ? (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center pb-16">
              <div role="alert">
                <EmptyMessage title={t('study.loadFailed')} detail={t('practice.loadFailedDetail')} />
              </div>
              <div className="-mt-12 flex gap-2">
                <Button type="button" onClick={page.retry}>
                  {t('common.retry')}
                </Button>
                {study.step === 'new' && (
                  <Button type="button" variant="outline" onClick={() => save({ ...study, step: 'typing' })}>
                    {t('study.choose.type')}
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <PageLoading />
          )}
        </PageFrame>
      )
    return (
      <>
        {failed}
        <ChoosePage
          article={article}
          study={study}
          words={words}
          rows={rows}
          onSave={save}
          onRename={(name) => void page.rename(name)}
          onDone={() => isChanging && onLeave()}
          onLeave={onLeave}
          onReload={onReload}
          onEditText={async () => {
            // Its name can have changed since the page was opened.
            const latest = await loadArticle(article.id)
            if (latest) setSession(createEditSession(latest))
          }}
          onPaste={(text) => void openText(text)}
        />
        <PasteDialog
          session={session}
          onClose={() => setSession(undefined)}
          onDone={async ({ name, lines }) => {
            const old = session?.article
            setSession(undefined)
            if (old) await saveEditedArticle(old, name, lines)
            onReload()
          }}
        />
      </>
    )
  }

  const filled = sections.filter(([from, to]) => to > from).length
  const number = sections.slice(0, study.unit + 1).filter(([from, to]) => to > from).length
  const isInSection = filled > 1 && study.step !== 'end' && !(study.extra && !study.isPaused)
  const isWaiting = page.isWaiting && study.step !== 'text'
  return (
    <>
      {failed}
      <PageFrame
        title={article.text.name}
        tabTitle={t('sentence.switch.articles')}
        meta={isInSection ? t('study.sectionOf', { number, total: filled }) : undefined}
        onClose={onLeave}
        closeText={t('article.back')}
      >
        {isWaiting ? (
          <PageLoading />
        ) : study.step === 'words' ? (
          <WordsPage key={`${study.unit}/${page.currentWords.map(({ name }) => name).join()}`} page={page} />
        ) : study.step === 'result' ? (
          <ResultPage page={page} />
        ) : study.step === 'end' ? (
          <EndPage page={page} onLeave={onLeave} />
        ) : (
          <ReadingPage key={study.unit} page={page} />
        )}
      </PageFrame>
    </>
  )
}
