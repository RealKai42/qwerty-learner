import type { Article } from '../../article'
import { createProgress, findLibraryArticle, getStudy, loadArticle, toResults, touch, withSections } from '../../article'
import type { ArticleLocationState } from '../../articleState'
import { learnHabit } from '../habit'
import { beginChoice } from '../study'
import type { LoadedStudy, OwnArticle } from '../useStudy'
import StudyPage from './StudyPage'
import TextPage from './TextPage'
import { PageLoading } from '@/components/PageShell'
import { useLeaveArticle } from '@/hooks/useLeaveArticle'
import { getArticleUrl } from '@/utils/articleUrl'
import { isChapterTextId } from '@/utils/chapterTexts'
import type { IArticleProgress } from '@/utils/db/articles'
import { readProgress, readRound, saveProgress } from '@/utils/db/articles'
import type { ReactNode } from 'react'
import { Fragment, useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/** What the page that types the sentences of an own article leads to. */
export type OwnArticleActions = {
  onWords: (progress: IArticleProgress) => void
  /** When another page is next. */
  onReload: () => void
}

type ArticleEntryProps = {
  id: string
  /** The page that types the sentences, and has the results. `own` is there for an article of the user. */
  renderTyping: (own?: OwnArticleActions) => ReactNode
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

/** An article that the user has pasted: its new words, its text to read or to type, and its end. */
function OwnArticleEntry({ id, renderTyping, renderFrame }: ArticleEntryProps) {
  const navigate = useNavigate()
  const state = useLocation().state as ArticleLocationState | null
  const { way, isInText } = state ?? {}
  const leave = useLeaveArticle()
  /** 'typing' also for an article that is gone, which that page knows about. */
  const [loaded, setLoaded] = useState<{ way: typeof way; study: LoadedStudy | 'typing'; version: number }>()
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let isCurrent = true
    const load = async (): Promise<LoadedStudy | 'typing'> => {
      const [article, saved] = await Promise.all([loadArticle(id), readProgress(id)])
      if (!isOwn(article) || !saved) return 'typing'
      const study = way === 'pick' && saved.study ? saved.study : getStudy(article, saved)
      if (!study || study.step === 'end' || (study.step === 'text' && study.view === 'type' && way !== 'choose')) return 'typing'
      if (study.step === 'new') await learnHabit()
      const progress = { ...createProgress(article), ...saved, study }
      return { article: withSections(article, study), progress, results: toResults(article, await readRound(id, progress.round)) }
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
  const go = (next: Pick<ArticleLocationState, 'way' | 'isInText'>) => {
    navigate(getArticleUrl(id), {
      replace: true,
      state: { isFromList: state?.isFromList, ...next } satisfies ArticleLocationState,
    })
    // It can be the way that the user is on already.
    reload()
  }
  const openWords = (progress: IArticleProgress) => {
    const { study } = progress
    if (study && study.words.length > 0) return go({ way: 'choose', isInText: true })
    saveProgress(touch({ ...progress, study: beginChoice(study) }))
    go({ way: 'pick', isInText: true })
  }

  // The page from before stays until the new one is there, but not one for another way.
  if (!loaded || loaded.way !== way) return <>{renderFrame(<PageLoading />)}</>
  if (loaded.study === 'typing')
    return <Fragment key={loaded.version}>{renderTyping({ onWords: openWords, onReload: way ? () => go({}) : reload })}</Fragment>
  const onLeave = () => (isInText ? go({}) : leave())
  const { step } = loaded.study.progress.study ?? {}
  if (step === 'text' && way !== 'choose')
    return (
      <TextPage
        key={loaded.version}
        loaded={loaded.study}
        onWords={openWords}
        onReload={way ? () => go({}) : reload}
        onLeave={() => leave()}
      />
    )
  return (
    <>
      {renderFrame(
        <StudyPage
          key={loaded.version}
          loaded={loaded.study}
          isChanging={way === 'choose'}
          onReload={way === 'pick' && step !== 'new' ? () => go({}) : reload}
          onChanged={onLeave}
          onLeave={onLeave}
        />,
      )}
    </>
  )
}
