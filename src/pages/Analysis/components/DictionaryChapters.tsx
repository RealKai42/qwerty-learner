import { formatPercent } from '../format'
import type { Stats } from '../stats/collect'
import { Figure } from './Section'
import { GHOST_BUTTON } from '@/components/ui/styles'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { openChapterAtom } from '@/store/dictPlaceAtom'
import { getChapterName } from '@/utils'
import { useSetAtom } from 'jotai'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

const SHOWN_COUNT = 3

const getColor = (share: number | undefined) =>
  share === undefined ? 'var(--level-0)' : `var(--stage-${share < 0.65 ? 0 : share < 0.85 ? 1 : 2})`

/** A square for every chapter of the dictionaries, the one practiced last first. */
export default function DictionaryChapters({ stats }: { stats: Stats }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const openChapter = useSetAtom(openChapterAtom)
  const [isShowingAll, setIsShowingAll] = useState(false)

  const lastDays = new Map<string, number>()
  stats.days.forEach(({ chapters }, day) => chapters.forEach((_, dict) => lastDays.set(dict, Math.max(day, lastDays.get(dict) ?? day))))
  const dictIds = Array.from(stats.chapters.keys()).sort((a, b) => (lastDays.get(b) ?? 0) - (lastDays.get(a) ?? 0))
  if (dictIds.length === 0) return null

  const open = (dictId: string, chapter: number) => {
    openChapter({ dictId, chapter, progress: null })
    navigate('/')
  }

  return (
    <div className="mt-9">
      <Figure title={t('analysis.chapters.title')} note={t('analysis.chapters.note')}>
        <ul className="space-y-4">
          {dictIds.slice(0, isShowingAll ? undefined : SHOWN_COUNT).map((dictId) => {
            const dictionary = idDictionaryMap[dictId]
            const chapters = stats.chapters.get(dictId)
            const name = getDictionaryName(dictionary)
            return (
              <li key={dictId} aria-label={name}>
                <p className="mb-1.5 text-sm text-gray-500 dark:text-gray-400">
                  <span className="mr-2 font-medium text-gray-900 dark:text-gray-100">{name}</span>
                  {t('analysis.chapters.count', { done: chapters?.size ?? 0, total: dictionary.chapterCount })}
                </p>
                <div className="flex flex-wrap">
                  {Array.from({ length: dictionary.chapterCount }, (_, chapter) => {
                    const share = chapters?.get(chapter)
                    const status =
                      share === undefined
                        ? t('analysis.chapters.unfinished')
                        : t('analysis.chapters.share', { share: formatPercent(share) })
                    return (
                      // The chapters are also in the gallery. Hundreds of stops here would only be in the way of the keyboard.
                      <button
                        key={chapter}
                        type="button"
                        tabIndex={-1}
                        aria-label={getChapterName(dictionary, chapter)}
                        data-tip={`${getChapterName(dictionary, chapter)}\n${status}`}
                        onClick={() => open(dictId, chapter)}
                        className="group p-[1.5px]"
                      >
                        <span
                          className="block h-[13px] w-[13px] rounded-[3px] group-hover:ring-2 group-hover:ring-indigo-400"
                          style={{ background: getColor(share) }}
                        />
                      </button>
                    )
                  })}
                </div>
              </li>
            )
          })}
        </ul>
        {dictIds.length > SHOWN_COUNT && !isShowingAll && (
          <button type="button" className={`mt-2 !px-2 ${GHOST_BUTTON}`} onClick={() => setIsShowingAll(true)}>
            {t('analysis.chapters.showAll', { total: dictIds.length })}
          </button>
        )}
      </Figure>
    </div>
  )
}
