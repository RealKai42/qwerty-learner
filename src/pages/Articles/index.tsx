import ArticleList from './components/ArticleList'
import ArticlePage from './components/ArticlePage'
import { PageColumn } from '@/components/PageShell'
import { useSearchParams } from 'react-router-dom'

/**
 * The list, or one article. The article is in the query and not in the path, because the build asks for its files next
 * to the page: below /articles/ they would be missing after a refresh.
 */
export default function ArticlesPage() {
  const [params] = useSearchParams()
  const id = params.get('id')
  if (id) return <ArticlePage key={id} id={id} />
  return (
    <PageColumn>
      <ArticleList />
    </PageColumn>
  )
}
