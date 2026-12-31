import ArticleList from './components/ArticleList'
import ArticlePage from './components/ArticlePage'
import ArticleEntry from './study/components/ArticleEntry'
import { PageColumn } from '@/components/PageShell'
import { useSearchParams } from 'react-router-dom'

/**
 * The list, or one article. The article is in the query and not in the path, because the build asks for its files next
 * to the page: below /articles/ they would be missing after a refresh.
 */
export default function ArticlesPage() {
  const [params] = useSearchParams()
  const id = params.get('id')
  if (id)
    return (
      <ArticleEntry
        key={id}
        id={id}
        renderTyping={(onChooseWords) => <ArticlePage id={id} onChooseWords={onChooseWords} />}
        renderFrame={(page) => <PageColumn>{page}</PageColumn>}
      />
    )
  return (
    <PageColumn>
      <ArticleList />
    </PageColumn>
  )
}
