import type { Article } from '../../article'
import { createProgress, findLibraryArticle, loadArticle, toResults, touch } from '../../article'
import type { ArticleLocationState } from '../../articleState'
import { createStudy } from '../study'
import type { LoadedStudy, OwnArticle } from '../useStudy'
import StudyPage from './StudyPage'
import { PageLoading } from '@/components/PageShell'
import { useLeaveArticle } from '@/hooks/useLeaveArticle'
import { isChapterTextId } from '@/utils/chapterTexts'
import type { IArticleProgress } from '@/utils/db/articles'
import { readProgress, readRound, saveProgress } from '@/utils/db/articles'
import type { ReactNode } from 'react'
import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

type ArticleEntryProps = {
  id: string
  /** The page that types the sentences. `onChooseWords` is there for an article that can be learned by its words. */
  renderTyping: (onChooseWords?: (progress: IArticleProgress) => void) => ReactNode
  /** Around the pages of this site or of a phone. */
  renderFrame: (page: ReactNode) => ReactNode
}

/** Another id needs a new key. */
export default function ArticleEntry(props: ArticleEntryProps) {
  const { id, renderTyping } = props
  if (findLibraryArticle(id) || isChapterTextId(id)) return <>{renderTyping()}</>
  return <OwnArticleEntry {...props} />
}

const isOwn = (article: Article | undefined): article is OwnArticle => !!article?.text

/** An article that the user has pasted: its words come first, unless the user only wants to type it. */
function OwnArticleEntry({ id, renderTyping, renderFrame }: ArticleEntryProps) {
  const { way } = (useLocation().state as ArticleLocationState | null) ?? {}
  const leave = useLeaveArticle()
  /** 'typing' also for an article that is gone, which that page knows about. */
  const [state, setState] = useState<{ way: typeof way; study: LoadedStudy | 'typing'; version: number }>()
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let isCurrent = true
    const load = async (): Promise<LoadedStudy | 'typing'> => {
      if (way === 'type') return 'typing'
      const [article, saved] = await Promise.all([loadArticle(id), readProgress(id)])
      if (!isOwn(article) || !saved?.study || saved.study.step === 'typing') return 'typing'
      const progress = { ...createProgress(article), ...saved }
      return { article, progress, results: toResults(article, await readRound(id, progress.round)) }
    }
    load()
      .catch((error) => {
        console.error('加载文章时出错：', error)
        return 'typing' as const
      })
      .then((study) => isCurrent && setState({ way, study, version }))
    return () => {
      isCurrent = false
    }
  }, [id, way, version])

  const reload = useCallback(() => setVersion((version) => version + 1), [])
  const chooseWords = (progress: IArticleProgress) => {
    saveProgress(touch({ ...progress, study: { ...(progress.study ?? createStudy()), step: 'new' } }))
    reload()
  }

  // The page from before stays until the new one is there, but not one for another way.
  if (!state || state.way !== way) return <>{renderFrame(<PageLoading />)}</>
  if (state.study === 'typing') return <>{renderTyping(way === 'type' ? undefined : chooseWords)}</>
  return (
    <>
      {renderFrame(
        <StudyPage key={state.version} loaded={state.study} isChanging={way === 'choose'} onReload={reload} onLeave={() => leave()} />,
      )}
    </>
  )
}
