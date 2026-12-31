import { TEXT_LINK } from '@/components/ui/styles'
import type { LanguageType } from '@/typings'
import { cn } from '@/utils/ui'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import IconChevronRight from '~icons/tabler/chevron-right'

/** The language as a sentence calls it. How Japanese is typed does not matter there. */
export const getLanguageName = (t: TFunction, language: LanguageType) =>
  t(language === 'code' ? 'memorize.language.code' : `wordBook.languages.${language === 'romaji' ? 'ja' : language}`)

type OtherReviewLinkProps = { count: number; language: LanguageType; onClick: () => void }

/** For those who learn two languages: the words of the other one do not wait unseen. It is a quiet line, and not one more thing to do. */
export default function OtherReviewLink({ count, language, onClick }: OtherReviewLinkProps) {
  const { t } = useTranslation()
  return (
    <p className="mt-5 text-[13px]">
      <button
        type="button"
        onClick={onClick}
        className={cn(
          TEXT_LINK,
          'inline-flex items-center gap-0.5 text-muted-foreground hover:text-foreground phone:-my-2 phone:min-h-11 phone:pr-3',
        )}
      >
        {t('memorize.language.other', { total: count, name: getLanguageName(t, language) })}
        <IconChevronRight aria-hidden className="h-3.5 w-3.5" />
      </button>
    </p>
  )
}
