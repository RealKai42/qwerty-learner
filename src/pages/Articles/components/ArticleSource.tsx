import { TEXT_LINK } from '@/components/ui/styles'
import type { LibraryArticle } from '@/resources/articles'
import { getByline } from '@/resources/articles'
import { useTranslation } from 'react-i18next'

/** Who wrote an article, where the text is from, and what was changed. */
export default function ArticleSource({ library, className = '' }: { library: LibraryArticle; className?: string }) {
  const { t, i18n } = useTranslation()
  if (library.chapterText) return <p className={`text-[13px] text-muted-foreground ${className}`}>{t('chapterText.source')}</p>
  return (
    <p className={`text-[13px] text-muted-foreground ${className}`}>
      {t('article.result.source', { by: getByline(library, i18n.language === 'en') })}{' '}
      <a href={library.source} target="_blank" rel="noreferrer" className={`underline underline-offset-2 ${TEXT_LINK}`}>
        {library.source.replace('https://github.com/', '')}
      </a>
      {library.original && (
        <>
          {' · '}
          <a href={library.original} target="_blank" rel="noreferrer" className={`underline underline-offset-2 ${TEXT_LINK}`}>
            {t('article.result.original')}
          </a>
        </>
      )}
      {library.license && (
        <>
          {' · '}
          {library.licenseUrl ? (
            <a href={library.licenseUrl} target="_blank" rel="noreferrer" className={`underline underline-offset-2 ${TEXT_LINK}`}>
              {t('article.license', { name: library.license })}
            </a>
          ) : (
            t(`article.licenses.${library.license}`, library.license)
          )}
        </>
      )}
      {/* With the changes, it is too much for one line. */}
      <span className={library.changes ? 'mt-0.5 block' : undefined}>
        {library.changes
          ? t('article.result.changes', {
              list: library.changes.map((change) => t(`article.changes.${change}`)).join(t('article.separator')),
            })
          : ''}
        {' · '}
        {t(library.authorZh ? 'article.aiEnglish' : 'article.ai')}
      </span>
    </p>
  )
}
