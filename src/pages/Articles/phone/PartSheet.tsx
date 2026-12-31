import type { Article, Results } from '../article'
import { findPart } from '../parts'
import Sheet from '@/components/phone/Sheet'
import SheetChoice from '@/components/phone/SheetChoice'
import { PHONE_BUTTON } from '@/components/phone/styles'
import { useTranslation } from 'react-i18next'

type PartSheetProps = {
  isOpen: boolean
  onClose: () => void
  article: Article
  name: string
  results: Results
  /** The sentence on show. */
  index: number
  /** Whether the user can go to another part. */
  hasParts: boolean
  /** Missing at the start of the article. */
  onRestart?: () => void
  /** For an article of the user. */
  onWords?: () => void
  onGoTo: (index: number) => void
  onLeave: () => void
}

/** Another part with one tap, and another article with one more. */
export default function PartSheet(props: PartSheetProps) {
  const { isOpen, onClose, article, name, results, index, hasParts, onRestart, onWords, onGoTo, onLeave } = props
  const { t } = useTranslation()
  const { starts, lines } = article
  const current = findPart(starts, index)
  return (
    <Sheet isOpen={isOpen} onClose={onClose} title={name}>
      <div className="flex flex-col gap-3">
        <button
          type="button"
          className={PHONE_BUTTON}
          onClick={() => {
            onClose()
            onLeave()
          }}
        >
          {t('article.others')}
        </button>
        {onWords && (
          <button
            type="button"
            className={PHONE_BUTTON}
            onClick={() => {
              onClose()
              onWords()
            }}
          >
            {t('study.words.open')}
          </button>
        )}
        {onRestart && (
          <button
            type="button"
            className={PHONE_BUTTON}
            onClick={() => {
              onClose()
              onRestart()
            }}
          >
            {t(article.text ? 'study.list.restart' : 'article.restart')}
          </button>
        )}
        {hasParts && (
          <div className="grid grid-cols-1 gap-2">
            {starts.map((start, part) => (
              <SheetChoice
                key={start}
                isCurrent={part === current}
                isDone={lines.slice(start, starts[part + 1]).every(({ id }) => results.has(id))}
                isWide
                onClick={() => {
                  onClose()
                  onGoTo(start)
                }}
              >
                {t('article.part', { number: part + 1 })}
                <span lang="en" translate="no" className="ml-3 text-[13px] font-normal text-muted-foreground">
                  {lines[start].text}
                </span>
              </SheetChoice>
            ))}
          </div>
        )}
      </div>
    </Sheet>
  )
}
