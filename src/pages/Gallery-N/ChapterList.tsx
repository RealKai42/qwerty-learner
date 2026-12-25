import type { DictPlace } from '@/store/dictPlaceAtom'
import type { Dictionary } from '@/typings'
import { getChapterName } from '@/utils'
import { db } from '@/utils/db'
import range from '@/utils/range'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

type ChapterListProps = {
  dictionary: Dictionary
  /** The chapter to go on with. No chapter is marked until it is known, so that the list does not jump. */
  current?: number
  progress?: DictPlace['progress']
  className?: string
  onOpen: (chapter: number) => void
}

export default function ChapterList({ dictionary, current, progress, className = '', onOpen }: ChapterListProps) {
  const { t } = useTranslation()
  const listRef = useRef<HTMLDivElement>(null)
  const practiceCounts = useChapterPracticeCounts(dictionary.id)

  useLayoutEffect(() => {
    const list = listRef.current
    const button = current === undefined ? undefined : (list?.children[current] as HTMLElement | undefined)
    if (list && button) list.scrollTop = button.offsetTop - list.offsetTop - list.clientHeight / 3
  }, [current])

  return (
    <div
      ref={listRef}
      className={`customized-scrollbar -mx-1 grid auto-rows-max grid-cols-[repeat(auto-fill,minmax(9.25rem,1fr))] gap-2 overflow-y-auto p-1 pr-2 ${className}`}
    >
      {range(0, dictionary.chapterCount, 1).map((index) => {
        const isCurrent = current === index
        const count = practiceCounts?.get(index)
        const name = getChapterName(dictionary, index)
        // The user has taken out all words of this chapter. The others keep their numbers.
        const section = dictionary.sections?.[index]
        const isEmpty = !!section && section.start === section.end
        const status = isEmpty
          ? t('gallery.noWordsLeft')
          : progress?.chapter === index
          ? t('gallery.inProgress', { word: progress.index + 1 })
          : count
          ? t('gallery.practiced', { times: count })
          : undefined
        return (
          <button
            key={index}
            type="button"
            aria-current={isCurrent}
            disabled={isEmpty}
            className={`flex h-11 items-center justify-between gap-2 rounded-lg border px-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
              isCurrent
                ? 'border-indigo-300 bg-indigo-50 dark:border-indigo-500/60 dark:bg-indigo-500/20'
                : 'border-gray-200 hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-700'
            }`}
            onClick={() => onOpen(index)}
          >
            <span className="truncate text-sm text-gray-900 dark:text-gray-100" title={name}>
              {name}
            </span>
            {status && (
              <span
                className={`shrink-0 text-xs tabular-nums ${
                  isCurrent ? 'text-indigo-700 dark:text-indigo-200' : 'text-gray-500 dark:text-gray-400'
                }`}
              >
                {status}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function useChapterPracticeCounts(dict: string): Map<number, number> | undefined {
  const [counts, setCounts] = useState<Map<number, number>>()

  useEffect(() => {
    let isStale = false
    db.chapterRecords
      .where({ dict })
      .toArray()
      .catch(() => [])
      .then((records) => {
        const result = new Map<number, number>()
        records.forEach(({ chapter }) => chapter !== null && result.set(chapter, (result.get(chapter) ?? 0) + 1))
        if (!isStale) setCounts(result)
      })
    return () => {
      isStale = true
    }
  }, [dict])

  return counts
}
