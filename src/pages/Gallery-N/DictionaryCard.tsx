import type { DictPractice } from './hooks/useDictPractices'
import { followPointer } from '@/components/magicui/spotlight'
import { FOCUS_RING } from '@/components/ui/styles'
import { getDictionaryDescription, getDictionaryName, getShelfText } from '@/i18n/dictionary'
import type { Dictionary } from '@/typings'
import { getPhrases } from '@/utils/getPhrases'
import { useTranslation } from 'react-i18next'
import IconCheck from '~icons/tabler/check'

/** In characters. It has room in one line of every card. */
const SHORT_PHRASE = 16

type DictionaryCardProps = {
  dictionary: Dictionary
  practice?: DictPractice
  isCurrent: boolean
  /** Says that a beginner starts with this one. */
  startNote?: string
  /** Replaces the description of the dictionary on the card. */
  description?: string
  /** Looks focused, while the focus is in the search box. */
  isMarked?: boolean
  onOpen: (dictId: string) => void
}

export default function DictionaryCard({ dictionary, practice, isCurrent, startNote, description, isMarked, onOpen }: DictionaryCardProps) {
  const { t } = useTranslation()
  const { chapterCount } = dictionary
  const name = getDictionaryName(dictionary)
  const shownDescription = description ?? getOwnDescription(dictionary)
  const phrases = getPhrases(shownDescription)
  // CET-4 is the current one before anything is chosen. Any other was chosen by the user.
  const isCurrentShown = isCurrent && !(startNote && dictionary.id === 'cet4')
  const progress = practice ? Math.ceil((practice.practicedChapterCount / chapterCount) * 100) : 0

  return (
    <button
      type="button"
      aria-current={isCurrent}
      onClick={() => onOpen(dictionary.id)}
      onPointerMove={followPointer}
      // A search can find hundreds. The ones out of view are not laid out until they are scrolled to.
      className={`spotlight flex h-28 flex-col rounded-lg border px-4 py-3 text-left [content-visibility:auto] active:bg-accent-press phone:h-auto ${startNote ? 'border-brand-line bg-brand-soft [--ground:color-mix(in_srgb,var(--primary)_8%,var(--background))]' : ''} ${FOCUS_RING} ${isMarked ? 'ring-2 ring-ring' : ''}`}
    >
      <span
        className="w-full truncate text-[15px] leading-5 font-medium text-foreground phone:line-clamp-2 phone:text-[17px] phone:leading-snug phone:whitespace-normal"
        title={name}
      >
        {name}
      </span>
      {shownDescription && (
        <span className="mt-0.5 line-clamp-2 w-full text-[13px] leading-5 text-muted-foreground" title={shownDescription}>
          {/* No lone character is left for the last line. On a phone, a line ends after a comma where it can. On a computer, only
              a short last phrase stays in one piece: with more of them, long descriptions would lose their ends. */}
          {phrases.map((phrase, i) => (
            <span
              key={i}
              className={`phone:inline-block phone:text-pretty ${i === phrases.length - 1 && phrase.length <= SHORT_PHRASE ? 'inline-block' : ''}`}
            >
              {phrase}
            </span>
          ))}
        </span>
      )}
      <span className="mt-auto flex w-full items-center gap-3 text-[13px] leading-5 text-muted-foreground tabular-nums phone:pt-1.5">
        <span>{t('common.wordCount', { total: dictionary.length })}</span>
        {isCurrentShown ? (
          <span className="text-brand-strong">{t('gallery.current')}</span>
        ) : (
          startNote && <span className="font-medium text-brand-strong">{getShelfText(startNote)}</span>
        )}
        {practice?.isFinished ? (
          <span className="ml-auto flex items-center gap-1 text-brand-strong">
            <IconCheck className="h-3.5 w-3.5" aria-hidden />
            {t('gallery.finished')}
          </span>
        ) : (
          progress > 0 && (
            <span
              className="ml-auto h-1 w-16 overflow-hidden rounded-full bg-border"
              role="img"
              aria-label={t('gallery.progress', { done: practice?.practicedChapterCount, total: chapterCount })}
              title={t('gallery.progress', { done: practice?.practicedChapterCount, total: chapterCount })}
            >
              <span className="block h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
            </span>
          )
        )}
      </span>
    </button>
  )
}

/** The description, unless it only repeats the name. */
export function getOwnDescription(dictionary: Dictionary): string {
  const description = getDictionaryDescription(dictionary).trim()
  return description === dictionary.name.trim() ? '' : description
}
