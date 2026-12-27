import { getStartOfNextVolume } from './hooks/useDictPlace'
import type { DictPractice } from './hooks/useDictPractices'
import useOpenChapter from './hooks/useOpenChapter'
import { getNeighbor } from './shelves'
import { RowButton } from '@/components/phone/KeyRow'
import { useIsPhone } from '@/hooks/useIsPhone'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { getChapterName } from '@/utils'
import { useTranslation } from 'react-i18next'

type RecentDictionariesProps = {
  /** The latest first. */
  practices: Map<string, DictPractice>
  currentDictId: string
  onOpen: (dictId: string) => void
}

/** The way back into the dictionaries that the user has practiced. */
export default function RecentDictionaries({ practices, currentDictId, onOpen }: RecentDictionariesProps) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const openChapter = useOpenChapter()
  if (practices.size === 0) return null

  return (
    <section
      aria-label={t('gallery.recent.label')}
      className="mb-7 grid grid-cols-2 gap-3 lg:grid-cols-3 phone:mb-5 phone:grid-cols-1 phone:gap-2"
    >
      {Array.from(practices)
        .slice(0, 3)
        .map(([id, { place, isAtEnd, isFinished }], position) => {
          const dictionary = idDictionaryMap[id]
          const name = getDictionaryName(dictionary)
          const next = isAtEnd ? getNeighbor(id, 1) : undefined
          const isCurrent = id === currentDictId
          const startsAgain = isAtEnd && isFinished
          const stop = place.progress ? t('gallery.inProgress', { word: place.progress.index + 1 }) : ''
          const status = startsAgain ? t('gallery.finished') : [getChapterName(dictionary, place.chapter), stop].filter(Boolean).join(' · ')

          const onContinue = () => {
            if (next) openChapter(next.dictionary.id, getStartOfNextVolume(practices.get(next.dictionary.id)))
            else openChapter(id, startsAgain ? { chapter: 0, progress: null } : place)
          }
          const action = next
            ? t(`gallery.next.${next.kind}`, { name: next.name })
            : startsAgain
              ? t('gallery.startAgain')
              : t('gallery.recent.continue')
          const label = next || startsAgain ? `${name} ${action}` : t('gallery.recent.continueName', { name })

          return (
            <div
              key={id}
              className={`items-center rounded-lg border transition-colors ${position === 2 ? 'hidden lg:flex' : 'flex'} ${
                isCurrent
                  ? 'border-indigo-300 bg-indigo-50 dark:border-indigo-500/60 dark:bg-indigo-500/20'
                  : 'border-gray-200 hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-800'
              }`}
            >
              <button
                type="button"
                onClick={() => onOpen(id)}
                className="min-w-0 flex-1 rounded-lg py-3 pl-4 text-left focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                <span
                  className="block truncate text-[15px] leading-5 font-medium text-gray-900 dark:text-gray-100 phone:line-clamp-2 phone:text-[17px] phone:leading-snug phone:whitespace-normal"
                  title={name}
                >
                  {name}
                </span>
                <span className="mt-0.5 block truncate text-[13px] leading-5 text-gray-500 tabular-nums dark:text-gray-300">{status}</span>
              </button>
              {isPhone ? (
                <RowButton isMain={isCurrent} label={label} className="mx-3 flex shrink-0" onClick={onContinue}>
                  {action}
                </RowButton>
              ) : (
                <button
                  type="button"
                  aria-label={label}
                  onClick={onContinue}
                  className={`mx-3 h-8 shrink-0 rounded-md px-3.5 text-sm font-medium whitespace-nowrap transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900 ${
                    isCurrent
                      ? 'bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600'
                  }`}
                >
                  {action}
                </button>
              )}
            </div>
          )
        })}
    </section>
  )
}
