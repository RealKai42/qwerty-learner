import { TEXT_LINK } from '@/components/ui/styles'
import { libraryArticles } from '@/resources/articles'
import { useTranslation } from 'react-i18next'

const repositories = Array.from(new Set(libraryArticles.map(({ source }) => source)))

/** Where the texts of the library are from. */
export default function LibrarySources() {
  const { t } = useTranslation()
  return (
    <div className="mt-6 text-[13px] leading-relaxed text-gray-500 dark:text-gray-400">
      <p>{t('article.sources')}</p>
      <details className="mt-1.5">
        <summary className={`w-fit cursor-pointer ${TEXT_LINK}`}>{t('article.repositories', { total: repositories.length })}</summary>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {repositories.map((url) => (
            <li key={url} className="max-w-full truncate">
              <a href={url} target="_blank" rel="noreferrer" className={`underline underline-offset-2 ${TEXT_LINK}`}>
                {url.replace('https://github.com/', '')}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-2">
          <a href="./article-licenses.txt" target="_blank" rel="noreferrer" className={`underline underline-offset-2 ${TEXT_LINK}`}>
            {t('article.notices')}
          </a>
        </p>
      </details>
    </div>
  )
}
