import type { Article, Results } from '../article'
import { findPart } from '../parts'
import DoneDot from '@/components/DoneDot'
import ListButton from '@/components/ListButton'
import Tooltip from '@/components/Tooltip'
import { Select } from '@/components/ui/select'
import { TOOL_BUTTON } from '@/components/ui/styles'
import { useIsAfterChapter } from '@/hooks/useLeaveArticle'
import { useTranslation } from 'react-i18next'
import IconChevronDown from '~icons/tabler/chevron-down'

const CHIP = `${TOOL_BUTTON} text-foreground`

/** The name of the article, which leads to the list, as the name of a dictionary does. */
export function ArticleNameButton({ article, onLeave }: { article: Article; onLeave: () => void }) {
  const { t, i18n } = useTranslation()
  const { library, text } = article
  const isAfterChapter = useIsAfterChapter()
  const name = library ? (i18n.language === 'en' ? library.title : library.titleZh) : text?.name
  return (
    <Tooltip content={t(isAfterChapter ? 'chapterText.leave' : 'article.others')} hotkey="esc" placement="bottom" className="min-w-0">
      <button
        type="button"
        className={`${CHIP} max-w-full min-w-0`}
        onClick={(e) => {
          e.currentTarget.blur()
          onLeave()
        }}
      >
        <span className="max-w-36 truncate lg:max-w-[16rem]">{name}</span>
        <IconChevronDown className="hidden h-3.5 w-3.5 shrink-0 text-faint-foreground md:block" />
      </button>
    </Tooltip>
  )
}

type PartButtonProps = {
  article: Article
  results: Results
  /** The sentence on show. */
  index: number
  onChange: (index: number) => void
}

export function PartButton({ article, results, index, onChange }: PartButtonProps) {
  const { t } = useTranslation()
  const { starts, lines } = article
  const current = findPart(starts, index)
  return (
    <Select
      value={`${current}`}
      onChoose={(part) => onChange(starts[Number(part)])}
      className="w-80"
      options={starts.map((start, part) => ({
        value: `${part}`,
        text: `${part + 1}`,
        content: (
          <>
            <span className="shrink-0">{t('article.part', { number: part + 1 })}</span>
            {lines.slice(start, starts[part + 1]).every(({ id }) => results.has(id)) && <DoneDot />}
            <span lang="en" translate="no" className="ml-auto truncate pl-2 text-[13px] font-normal text-muted-foreground">
              {lines[start].text}
            </span>
          </>
        ),
      }))}
    >
      <ListButton tooltip={t('article.switchPart')}>{t('article.part', { number: current + 1 })}</ListButton>
    </Select>
  )
}
