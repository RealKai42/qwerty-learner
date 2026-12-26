import type { DictPractice } from './hooks/useDictPractices'
import { getDictionaryDescription, getDictionaryName } from '@/i18n/dictionary'
import type { Dictionary } from '@/typings'
import { useTranslation } from 'react-i18next'
import IconCheck from '~icons/tabler/check'

type DictionaryCardProps = {
  dictionary: Dictionary
  practice?: DictPractice
  isCurrent: boolean
  /** Replaces the description of the dictionary on the card. */
  description?: string
  /** Looks focused, while the focus is in the search box. */
  isMarked?: boolean
  onOpen: (dictId: string) => void
}

export default function DictionaryCard({ dictionary, practice, isCurrent, description, isMarked, onOpen }: DictionaryCardProps) {
  const { t } = useTranslation()
  const { chapterCount } = dictionary
  const name = getDictionaryName(dictionary)
  const shownDescription = description ?? getOwnDescription(dictionary)
  const progress = practice ? Math.ceil((practice.practicedChapterCount / chapterCount) * 100) : 0

  return (
    <button
      type="button"
      aria-current={isCurrent}
      onClick={() => onOpen(dictionary.id)}
      // A search can find hundreds. The ones out of view are not laid out until they are scrolled to.
      className={`flex h-[5.75rem] flex-col rounded-lg border border-gray-200 px-4 py-3 text-left transition-colors [content-visibility:auto] hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 phone:h-auto dark:border-gray-700 dark:hover:bg-gray-800 ${
        isMarked ? 'ring-2 ring-indigo-400' : ''
      }`}
    >
      <span
        className="w-full truncate text-[15px] font-medium leading-5 text-gray-900 phone:line-clamp-2 phone:whitespace-normal phone:text-[17px] phone:leading-snug dark:text-gray-100"
        title={name}
      >
        {name}
      </span>
      {shownDescription && (
        <span
          className="mt-0.5 w-full truncate text-[13px] leading-5 text-gray-500 phone:line-clamp-2 phone:whitespace-normal dark:text-gray-400"
          title={shownDescription}
        >
          {shownDescription}
        </span>
      )}
      <span className="mt-auto flex w-full items-center gap-3 text-[13px] tabular-nums leading-5 text-gray-500 phone:pt-1.5 dark:text-gray-400">
        <span>{t('common.wordCount', { total: dictionary.length })}</span>
        {practice?.isFinished ? (
          <span className="ml-auto flex items-center gap-1 text-indigo-700 dark:text-indigo-200">
            <IconCheck className="h-3.5 w-3.5" aria-hidden />
            {t('gallery.finished')}
          </span>
        ) : (
          <>
            {isCurrent && practice && <span className="text-indigo-700 dark:text-indigo-200">{t('gallery.current')}</span>}
            {progress > 0 && (
              <span
                className="ml-auto h-1 w-16 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"
                role="img"
                aria-label={t('gallery.progress', { done: practice?.practicedChapterCount, total: chapterCount })}
                title={t('gallery.progress', { done: practice?.practicedChapterCount, total: chapterCount })}
              >
                <span className="block h-full rounded-full bg-indigo-600 dark:bg-indigo-400" style={{ width: `${progress}%` }} />
              </span>
            )}
          </>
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
