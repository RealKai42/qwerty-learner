import type { Article } from '../../article'
import { createProgress, findLibraryArticle, isTypedBefore, loadArticle, toResults, touch } from '../../article'
import type { ArticleLocationState } from '../../articleState'
import { beginChoice, leaveChoice } from '../study'
import type { LoadedStudy, OwnArticle } from '../useStudy'
import StudyPage from './StudyPage'
import { PageLoading } from '@/components/PageShell'
import { useLeaveArticle } from '@/hooks/useLeaveArticle'
import { getArticleUrl } from '@/utils/articleUrl'
import { isChapterTextId } from '@/utils/chapterTexts'
import type { IArticleProgress } from '@/utils/db/articles'
import { readProgress, readRound, saveProgress } from '@/utils/db/articles'
import type { ReactNode } from 'react'
import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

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
  const navigate = useNavigate()
  const state = useLocation().state as ArticleLocationState | null
  const { way } = state ?? {}
  const leave = useLeaveArticle()
  /** 'typing' also for an article that is gone, which that page knows about. */
  const [loaded, setLoaded] = useState<{ way: typeof way; study: LoadedStudy | 'typing'; version: number }>()
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let isCurrent = true
    const load = async (): Promise<LoadedStudy | 'typing'> => {
      if (way === 'type') return 'typing'
      const [article, saved] = await Promise.all([loadArticle(id), readProgress(id)])
      if (!isOwn(article) || !saved?.study) return 'typing'
      const study = way === 'pick' ? saved.study : leaveChoice(saved.study)
      if (study.step === 'typing') return 'typing'
      // The user has only looked at the words, and goes on with the typing.
      if (study.step === 'new' && isTypedBefore(saved) && way !== 'pick') return 'typing'
      const progress = { ...createProgress(article), ...saved, study }
      return { article, progress, results: toResults(article, await readRound(id, progress.round)) }
    }
    load()
      .catch((error) => {
        console.error('加载文章时出错：', error)
        return 'typing' as const
      })
      .then((study) => isCurrent && setLoaded({ way, study, version }))
    return () => {
      isCurrent = false
    }
  }, [id, way, version])

  const reload = useCallback(() => setVersion((version) => version + 1), [])
  const chooseWords = (progress: IArticleProgress) => {
    saveProgress(touch({ ...progress, study: beginChoice(progress.study) }))
    navigate(getArticleUrl(id), { replace: true, state: { ...state, way: 'pick' } satisfies ArticleLocationState })
    // It can be the way that the user is on already.
    reload()
  }

  // The page from before stays until the new one is there, but not one for another way.
  if (!loaded || loaded.way !== way) return <>{renderFrame(<PageLoading />)}</>
  if (loaded.study === 'typing') return <>{renderTyping(way === 'type' ? undefined : chooseWords)}</>
  return (
    <>
      {renderFrame(
        <StudyPage key={loaded.version} loaded={loaded.study} isChanging={way === 'choose'} onReload={reload} onLeave={() => leave()} />,
      )}
    </>
  )
}
