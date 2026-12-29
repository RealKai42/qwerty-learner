import { useChapterPracticeCounts } from './hooks/useChapterPracticeCounts'
import { CARD_OFF, CARD_ON, FOCUS_RING } from '@/components/ui/styles'
import type { DictPlace } from '@/store/dictPlaceAtom'
import type { Dictionary } from '@/typings'
import { getChapterName } from '@/utils'
import range from '@/utils/range'
import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

type ChapterListProps = {
  dictionary: Dictionary
  /** The chapter to go on with. No chapter is marked until it is known, so that the list does not jump. */
  current?: number
  progress?: DictPlace['progress']
  onOpen: (chapter: number) => void
}

export default function ChapterList({ dictionary, current, progress, onOpen }: ChapterListProps) {
  const { t } = useTranslation()
  const listRef = useRef<HTMLDivElement>(null)
  const practiceCounts = useChapterPracticeCounts(dictionary.id)

  useLayoutEffect(() => {
    const list = listRef.current
    const buttons = Array.from(list?.querySelectorAll('button') ?? [])
    if (!list || current === undefined || !buttons[current]) return
    // About a third from the top, and with a whole row there.
    const top = buttons[current].offsetTop - list.clientHeight / 3
    const first = buttons.find(({ offsetTop }) => offsetTop >= top)
    if (first) list.scrollTop = first.offsetTop - buttons[0].offsetTop
  }, [current])

  return (
    <div
      ref={listRef}
      className="customized-scrollbar -mr-6 -ml-1 max-h-[inherit] overflow-x-hidden overflow-y-auto scroll-fade pt-1 pb-6 pl-1"
    >
      {/* As wide as what is above the list. The scrollbar stands beside it, and takes nothing from it where it has a place of its own. */}
      <div className="grid w-[100cqw] auto-rows-max grid-cols-[repeat(auto-fill,minmax(9.25rem,1fr))] gap-2">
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
              className={`flex h-11 items-center justify-between gap-2 rounded-lg border px-3 text-left disabled:pointer-events-none disabled:opacity-50 ${FOCUS_RING} ${isCurrent ? CARD_ON : CARD_OFF}`}
              onClick={() => onOpen(index)}
            >
              <span className="truncate text-sm text-foreground" title={name}>
                {name}
              </span>
              {status && (
                <span className={`shrink-0 text-xs tabular-nums ${isCurrent ? 'text-brand-strong' : 'text-muted-foreground'}`}>
                  {status}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
