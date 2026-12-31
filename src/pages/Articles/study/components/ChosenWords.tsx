import type { FoundWord } from '../words'
import { isComposing } from '@/components/ui/search-field'
import { FIELD, FOCUS_RING, ICON_BUTTON } from '@/components/ui/styles'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconX from '~icons/tabler/x'

type ChosenWordsProps = {
  words: FoundWord[]
  /** The section of each word. */
  sections: number[]
  hasSections: boolean
  /** Words that no dictionary has. They are not chosen, but the user should know about them. */
  missing: string[]
  /** Whether the meaning of a word is still on its way. */
  isLoading: (key: string) => boolean
  onAdd: (key: string) => void
  onRemove: (key: string) => void
  onMeaning: (key: string, meaning: string) => void
  onFind: (key: string) => void
}

/** The words that will be the dictionary. */
export default function ChosenWords({
  words,
  sections,
  hasSections,
  missing,
  isLoading,
  onAdd,
  onRemove,
  onMeaning,
  onFind,
}: ChosenWordsProps) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState<string>()
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-fade pb-6" data-testid="study-words">
      {words.length === 0 && <p className="py-5 text-[15px] leading-relaxed text-muted-foreground">{t('study.choose.noneDetail')}</p>}
      <ul>
        {words.map(({ key, name, trans }, index) => {
          const section = sections[index]
          const meaning = trans.join('；')
          const isEditing = editing === key || (!meaning && !isLoading(key))
          return (
            <li key={key}>
              {hasSections && section !== sections[index - 1] && (
                <p className="pt-3 pb-1 text-[13px] text-muted-foreground">
                  {t('study.choose.sectionCount', { number: section + 1, count: sections.filter((other) => other === section).length })}
                </p>
              )}
              <div className="flex items-center gap-2 border-b border-border">
                <button
                  type="button"
                  lang="en"
                  translate="no"
                  className={`w-[36%] shrink-0 rounded-sm py-2 text-left font-mono text-[15px] wrap-anywhere text-foreground hover:text-brand ${FOCUS_RING}`}
                  onClick={() => onFind(key)}
                >
                  {name}
                </button>
                {isEditing ? (
                  <input
                    // The meaning can come later than the row.
                    key={meaning}
                    autoFocus={editing === key}
                    defaultValue={meaning}
                    maxLength={200}
                    aria-label={t('study.choose.meaningOf', { word: name })}
                    placeholder={t('study.choose.writeMeaning')}
                    className={`${FIELD} h-9 min-w-0 flex-1 px-2 text-sm phone:h-11 phone:text-base`}
                    onBlur={(event) => {
                      if (event.target.value.trim() !== meaning) onMeaning(key, event.target.value.trim())
                      setEditing(undefined)
                    }}
                    onKeyDown={(event) => {
                      if (isComposing(event) || (event.key !== 'Enter' && event.key !== 'Escape')) return
                      // Neither starts the practice nor leaves the page.
                      event.stopPropagation()
                      event.preventDefault()
                      if (event.key === 'Escape') event.currentTarget.value = meaning
                      event.currentTarget.blur()
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    aria-label={t('study.choose.editMeaning', { word: name })}
                    className={`min-h-9 min-w-0 flex-1 rounded-sm py-1.5 text-left text-sm leading-5 text-secondary-foreground hover:text-foreground phone:min-h-11 ${FOCUS_RING}`}
                    onClick={() => setEditing(key)}
                  >
                    <span className="line-clamp-2">{meaning}</span>
                  </button>
                )}
                <button
                  type="button"
                  aria-label={t('study.choose.remove', { word: name })}
                  className={ICON_BUTTON}
                  onClick={() => onRemove(key)}
                >
                  <IconX className="h-4 w-4" />
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      {missing.length > 0 && (
        <div className="pt-4 text-[13px] leading-6 text-muted-foreground">
          {t('study.choose.missing')}
          <span className="mt-1 flex flex-wrap gap-1.5">
            {missing.map((key) => (
              <button
                key={key}
                type="button"
                lang="en"
                translate="no"
                className={`h-7 rounded-md bg-muted px-2 font-mono text-foreground hover:bg-border phone:h-11 phone:px-3 ${FOCUS_RING}`}
                onClick={() => onAdd(key)}
              >
                {key}
              </button>
            ))}
          </span>
        </div>
      )}
    </div>
  )
}
