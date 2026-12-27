import type { WordExample } from '@/typings'
import { useTranslation } from 'react-i18next'

/** Who wrote the sentence. */
export default function SentenceSource({ tatoeba }: Pick<WordExample, 'tatoeba'>) {
  const { t } = useTranslation()
  if (!tatoeba) return <span title={t('example.aiDetail')}>{t('example.ai')}</span>
  const { id, author, zhAuthor, edited } = tatoeba
  return (
    <a
      href={`https://tatoeba.org/zh-cn/sentences/show/${id}`}
      target="_blank"
      rel="noreferrer"
      title={t(edited ? 'example.tatoebaEdited' : 'example.tatoeba', { author, zhAuthor })}
      className="rounded-sm hover:underline focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400"
      onClick={(e) => e.currentTarget.blur()}
    >
      {`Tatoeba · ${author}`}
    </a>
  )
}
