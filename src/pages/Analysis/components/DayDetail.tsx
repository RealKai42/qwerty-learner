import { formatDay } from '../format'
import { useWrittenWords } from '../hooks/useWordInfo'
import type { DayStats } from '../stats/collect'
import { useShowTip } from './HoverTips'
import { describeDay } from './describeDay'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { getChapterName } from '@/utils'
import type { PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'

const MAX_WORDS = 8
const MAX_DICTIONARIES = 4

type DayDetailProps = { day: number; today: number; stats?: DayStats; articleNames: Map<string, string> }

export default function DayDetail({ day, today, stats, articleNames }: DayDetailProps) {
  const { t } = useTranslation()
  const showTip = useShowTip()
  const minutes = stats ? Math.round(stats.seconds / 60) : 0

  const practices = Array.from(stats?.chapters ?? []).flatMap(([dictId, chapters]) => {
    const dictionary = idDictionaryMap[dictId]
    if (!dictionary) return []
    const name = getDictionaryName(dictionary)
    const numbers = Array.from(chapters).filter((chapter) => chapter >= 0)
    // Without a chapter, the words are from a review or a list.
    if (numbers.length === 0) return [t('analysis.day.review', { name })]
    if (numbers.length === 1) return [`${name} ${getChapterName(dictionary, numbers[0])}`]
    return [t('analysis.day.chapters', { name, total: numbers.length })]
  })
  const articles = Array.from(stats?.articles.keys() ?? [], (id) => articleNames.get(id) ?? t('analysis.articles.deleted'))
  const mistakes = Array.from(stats?.mistakes.values() ?? []).sort((a, b) => b.count - a.count)
  const shownMistakes = mistakes.slice(0, MAX_WORDS)
  const getWritten = useWrittenWords(shownMistakes)

  return (
    <div role="status" className="min-h-38 rounded-xl bg-muted/60 px-4 py-3.5 text-sm text-secondary-foreground">
      <p className="text-[15px] font-semibold text-foreground">{day === today ? t('analysis.day.today') : formatDay(day, today)}</p>
      {stats ? (
        <>
          <p className="mt-1">
            {describeDay(stats, t)}
            {minutes > 0 && t(stats.words.size > 0 ? 'analysis.day.minutes' : 'analysis.day.textMinutes', { total: minutes })}
          </p>
          {[...practices, ...articles].slice(0, MAX_DICTIONARIES).map((practice) => (
            <p key={practice} className="mt-0.5">
              {practice}
            </p>
          ))}
          {mistakes.length > 0 && (
            <>
              <p className="mt-2.5 text-[13px] text-muted-foreground">{t('analysis.day.mistakes')}</p>
              <ul className="mt-1 flex flex-wrap gap-1">
                {shownMistakes.map((mistake) => {
                  const { text, lang } = getWritten(mistake)
                  const show = (event: PointerEvent) =>
                    showTip(event, { title: mistake.word, word: mistake, detail: t('analysis.mistakes.tip', { total: mistake.count }) })
                  return (
                    <li
                      key={`${mistake.dict} ${mistake.word}`}
                      lang={lang}
                      onPointerMove={show}
                      onPointerUp={show}
                      className="max-w-full cursor-default truncate rounded-sm bg-segment px-1.5 text-[13px] leading-6"
                    >
                      {text}
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </>
      ) : (
        <p className="mt-1">{t('analysis.calendar.none')}</p>
      )}
    </div>
  )
}
