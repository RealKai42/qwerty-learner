import { formatPercent } from '../format'
import type { Stats } from '../stats/collect'
import { getChapterLevel } from '../stats/levels'
import { getPracticedDictionaries } from '../stats/summarize'
import { Figure } from './Section'
import ShareButton from './ShareButton'
import { GHOST_BUTTON } from '@/components/ui/styles'
import { useIsPhone } from '@/hooks/useIsPhone'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { openChapterAtom } from '@/store/dictPlaceAtom'
import { getChapterName } from '@/utils'
import { useSetAtom } from 'jotai'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

const SHOWN_COUNT = 3

const getColor = (share: number | undefined) => (share === undefined ? 'var(--level-0)' : `var(--stage-${getChapterLevel(share)})`)

/** A square for every chapter of the dictionaries, the one practiced last first. */
export default function DictionaryChapters({ stats }: { stats: Stats }) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const navigate = useNavigate()
  const openChapter = useSetAtom(openChapterAtom)
  const [isShowingAll, setIsShowingAll] = useState(false)

  const dictIds = getPracticedDictionaries(stats)
  if (dictIds.length === 0) return null

  const open = (dictId: string, chapter: number) => {
    openChapter({ dictId, chapter, progress: null })
    navigate('/')
  }

  return (
    <div className="mt-9">
      <Figure title={t('analysis.chapters.title')} note={t(isPhone ? 'phone.chapterSquares' : 'analysis.chapters.note')}>
        <ul className="space-y-4">
          {dictIds.slice(0, isShowingAll ? undefined : SHOWN_COUNT).map((dictId) => {
            const dictionary = idDictionaryMap[dictId]
            const chapters = stats.chapters.get(dictId)
            const name = getDictionaryName(dictionary)
            return (
              <li key={dictId} aria-label={name}>
                <div className="mb-1 flex items-center text-sm text-gray-500 dark:text-gray-400">
                  <p>
                    <span className="mr-2 font-medium text-gray-900 dark:text-gray-100">{name}</span>
                    {t('analysis.chapters.count', { done: chapters?.size ?? 0, total: dictionary.chapterCount })}
                  </p>
                  <ShareButton kind="dict" dictId={dictId} title={name} />
                </div>
                <div className="flex flex-wrap">
                  {Array.from({ length: dictionary.chapterCount }, (_, chapter) => {
                    const share = chapters?.get(chapter)
                    const status =
                      share === undefined
                        ? t('analysis.chapters.unfinished')
                        : t('analysis.chapters.share', { share: formatPercent(share) })
                    const tip = `${getChapterName(dictionary, chapter)}\n${status}`
                    // A finger is larger than a square, so a tap only tells about the chapter. The gallery opens it.
                    if (isPhone)
                      return (
                        <span key={chapter} data-tip={tip} className="p-[1.5px]">
                          <span className="block h-[17px] w-[17px] rounded-sm" style={{ background: getColor(share) }} />
                        </span>
                      )
                    return (
                      // The chapters are also in the gallery. Hundreds of stops here would only be in the way of the keyboard.
                      <button
                        key={chapter}
                        type="button"
                        tabIndex={-1}
                        aria-label={getChapterName(dictionary, chapter)}
                        data-tip={tip}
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
          <button type="button" className={`mt-2 px-2! ${GHOST_BUTTON}`} onClick={() => setIsShowingAll(true)}>
            {t('analysis.chapters.showAll', { total: dictIds.length })}
          </button>
        )}
      </Figure>
    </div>
  )
}
