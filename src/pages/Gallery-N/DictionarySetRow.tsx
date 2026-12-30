import type { DictPractice } from './hooks/useDictPractices'
import { CARD_OFF, CARD_ON, FOCUS_RING } from '@/components/ui/styles'
import { useIsPhone } from '@/hooks/useIsPhone'
import { getDictionaryName, getShelfText } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import type { DictionarySet } from '@/resources/dictionaryShelves'
import type { KeyboardEvent } from 'react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconCheck from '~icons/tabler/check'

type DictionarySetRowProps = {
  set: DictionarySet
  practices: Map<string, DictPractice>
  currentDictId: string
  onOpen: (dictId: string) => void
}

/** How wide a button has to be for a name, in pixels. A Chinese character is twice as wide as a letter. */
const getWidth = (name: string) =>
  Array.from(name).reduce((sum, char) => sum + (char > '\u2e7f' ? 14.5 : /[A-Z&mw]/.test(char) ? 11 : 8), 12)
const CHECK_WIDTH = 18
const GAP = 8

/** As many columns as have room. Six volumes are in one line, or in two of three, but not five and a lone one. */
function getPhoneColumns(count: number, minWidth: number) {
  // Three of these have room on every phone.
  const isInHalves = count === 6 && minWidth <= 88
  const third = `calc((100% - ${2 * GAP}px) / 3 - 1px)`
  // Below the width of six, the middle one is far too large, and above it negative.
  const width = isInHalves ? `clamp(${minWidth}px, (${6 * minWidth + 5 * GAP}px - 100%) * 999, ${third})` : `${minWidth}px`
  return `repeat(auto-fill, minmax(${width}, 1fr))`
}

/** The volumes of a set. They take one stop of the Tab key, and the arrow keys move between them. */
export default function DictionarySetRow({ set, practices, currentDictId, onOpen }: DictionarySetRowProps) {
  const { t } = useTranslation()
  const headingId = useId()
  const isPhone = useIsPhone()
  const [focusedIndex, setFocusedIndex] = useState(() =>
    Math.max(
      set.volumes.findIndex(([id]) => id === currentDictId),
      0,
    ),
  )

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
    const buttons = Array.from(event.currentTarget.children) as HTMLElement[]
    const nextRow = buttons.findIndex((button) => button.offsetTop > buttons[0].offsetTop)
    const columns = nextRow < 0 ? buttons.length : nextRow
    const steps: Record<string, number | undefined> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }
    const step = steps[event.key]
    if (!step) return
    event.preventDefault()
    buttons[buttons.indexOf(event.target as HTMLElement) + step]?.focus()
  }

  const hasFinished = set.volumes.some(([id]) => practices.get(id)?.isFinished)
  const minWidth = Math.max(60, ...set.volumes.map(([, name]) => getWidth(getShelfText(name)))) + (hasFinished ? CHECK_WIDTH : 0)

  return (
    <div className="grid gap-x-4 gap-y-2.5 border-t border-border py-4 first:border-t-0 lg:grid-cols-[10.5rem_minmax(0,1fr)]">
      <div id={headingId} className="flex items-baseline gap-2 lg:block lg:pt-2">
        <h3 className="text-[15px] leading-5.5 font-medium text-foreground">{getShelfText(set.name)}</h3>
        {set.note && <p className="text-[13px] text-muted-foreground">{getShelfText(set.note)}</p>}
      </div>
      <div
        role="group"
        aria-labelledby={headingId}
        onKeyDown={onKeyDown}
        // On a phone, there is no pointer that shows the rest of a name.
        style={isPhone ? { gridTemplateColumns: getPhoneColumns(set.volumes.length, minWidth) } : undefined}
        className="grid grid-cols-5 gap-2 sm:grid-cols-6 md:grid-cols-7 lg:grid-cols-8 [&:lang(en)]:grid-cols-4 lg:[&:lang(en)]:grid-cols-6"
      >
        {set.volumes.map(([id, name], index) => {
          const dictionary = idDictionaryMap[id]
          const practice = practices.get(id)
          const isCurrent = id === currentDictId && !!practice
          const details = [getDictionaryName(dictionary), t('common.wordCount', { total: dictionary.length })]
          if (practice) {
            const progress = { done: practice.practicedChapterCount, total: dictionary.chapterCount }
            details.push(practice.isFinished ? t('gallery.finished') : t('gallery.progress', progress))
          }
          const label = details.join(t('common.comma'))
          return (
            <button
              key={id}
              type="button"
              title={label}
              aria-label={label}
              aria-current={isCurrent}
              tabIndex={index === focusedIndex ? 0 : -1}
              onFocus={() => setFocusedIndex(index)}
              onClick={() => onOpen(id)}
              className={`relative flex h-9.5 items-center justify-center gap-1 overflow-hidden rounded-lg border px-0.5 text-sm phone:h-11 ${FOCUS_RING} ${
                isCurrent ? `${CARD_ON} font-medium text-brand-strong` : `${CARD_OFF} text-foreground`
              }`}
            >
              {practice?.isFinished && <IconCheck className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden />}
              <span className="truncate">{getShelfText(name)}</span>
              {practice && !practice.isFinished && (
                <span
                  className="absolute bottom-0 left-0 h-[3px] bg-primary"
                  style={{ width: `${(practice.practicedChapterCount / dictionary.chapterCount) * 100}%` }}
                />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
