import ArticleEntry from '../study/components/ArticleEntry'
import PhoneArticleList from './PhoneArticleList'
import PhoneArticlePage from './PhoneArticlePage'
import PhoneFrame from '@/components/phone/PhoneFrame'
import { usePhonePractice } from '@/components/phone/usePhonePractice'
import { useSearchParams } from 'react-router-dom'

/** The list, or one article, as on a computer. */
export default function PhoneArticlesPage() {
  const [params] = useSearchParams()
  const id = params.get('id')
  usePhonePractice()
  if (!id) return <PhoneArticleList />
  return (
    <ArticleEntry
      key={id}
      id={id}
      renderTyping={(own) => <PhoneArticlePage id={id} own={own} />}
      renderFrame={(page) => <PhoneFrame>{page}</PhoneFrame>}
    />
  )
}
