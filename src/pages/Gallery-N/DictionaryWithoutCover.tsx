import DictDetail from './DictDetail'
import { useDictStats } from './hooks/useDictStats'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'
import useIntersectionObserver from '@/hooks/useIntersectionObserver'
import { getDictionaryDescription, getDictionaryName } from '@/i18n/dictionary'
import { currentDictIdAtom } from '@/store'
import type { Dictionary } from '@/typings'
import * as Progress from '@radix-ui/react-progress'
import { useAtomValue } from 'jotai'
import { useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'

interface Props {
  dictionary: Dictionary
  /** Replaces the description of the dictionary on the card. */
  description?: string
  /** Looks focused, while the focus is in the search box. */
  isMarked?: boolean
}

export default function DictionaryComponent({ dictionary, description = getDictionaryDescription(dictionary), isMarked }: Props) {
  const { t } = useTranslation()
  const currentDictID = useAtomValue(currentDictIdAtom)

  const divRef = useRef<HTMLDivElement>(null)
  const entry = useIntersectionObserver(divRef, {})
  const isVisible = !!entry?.isIntersecting
  const dictStats = useDictStats(dictionary.id, isVisible)
  const { chapterCount } = dictionary
  const isSelected = currentDictID === dictionary.id
  const progress = useMemo(
    () => (dictStats ? Math.ceil((dictStats.exercisedChapterCount / chapterCount) * 100) : 0),
    [dictStats, chapterCount],
  )

  return (
    <Dialog>
      <DialogTrigger asChild>
        <div
          ref={divRef}
          className={`flex h-[6.75rem] cursor-pointer flex-col rounded-lg border px-4 py-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
            isSelected
              ? 'border-indigo-300 bg-indigo-50 dark:border-indigo-500/60 dark:bg-indigo-500/20'
              : 'border-gray-200 hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-800'
          } ${isMarked ? 'ring-2 ring-indigo-400' : ''}`}
          role="button"
          tabIndex={0}
          aria-current={isSelected}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return
            e.preventDefault()
            e.currentTarget.click()
          }}
        >
          <p className="w-full truncate text-[15px] font-medium text-gray-900 dark:text-gray-100" title={getDictionaryName(dictionary)}>
            {getDictionaryName(dictionary)}
          </p>
          <p className="mt-0.5 w-full truncate text-[13px] text-gray-500 dark:text-gray-400" title={description}>
            {description}
          </p>
          <div className="mt-auto flex items-center gap-3 text-[13px] tabular-nums text-gray-500 dark:text-gray-400">
            <span>{t('common.wordCount', { total: dictionary.length })}</span>
            {isSelected && <span className="text-indigo-700 dark:text-indigo-200">{t('gallery.current')}</span>}
            {progress > 0 && (
              <span
                className="ml-auto flex items-center gap-2"
                title={t('gallery.progress', { done: dictStats?.exercisedChapterCount, total: chapterCount })}
              >
                <Progress.Root value={progress} max={100} className="h-1 w-16 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                  <Progress.Indicator className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400" style={{ width: `${progress}%` }} />
                </Progress.Root>
                {progress}%
              </span>
            )}
          </div>
        </div>
      </DialogTrigger>
      <DialogContent className="w-[56rem] max-w-[calc(100vw-2rem)] !rounded-xl p-7">
        <DictDetail dictionary={dictionary} />
      </DialogContent>
    </Dialog>
  )
}
