import PhoneArticleList from './PhoneArticleList'
import PhoneArticlePage from './PhoneArticlePage'
import { usePhonePractice } from '@/components/phone/usePhonePractice'
import { useSearchParams } from 'react-router-dom'

/** The list, or one article, as on a computer. */
export default function PhoneArticlesPage() {
  const [params] = useSearchParams()
  const id = params.get('id')
  usePhonePractice()
  return id ? <PhoneArticlePage key={id} id={id} /> : <PhoneArticleList />
}
