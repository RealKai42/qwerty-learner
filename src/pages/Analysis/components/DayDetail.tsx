import { formatDay } from '../format'
import type { DayStats } from '../stats/collect'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { getChapterName } from '@/utils'
import { useTranslation } from 'react-i18next'

const MAX_WORDS = 8
const MAX_DICTIONARIES = 4

export default function DayDetail({ day, today, stats }: { day: number; today: number; stats?: DayStats }) {
  const { t } = useTranslation()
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
  const mistakes = Array.from(stats?.mistakes ?? []).sort((a, b) => b[1] - a[1])

  return (
    <div
      role="status"
      className="min-h-[9.5rem] rounded-xl bg-gray-50 px-4 py-3.5 text-sm text-gray-600 dark:bg-gray-800 dark:text-gray-300"
    >
      <p className="text-[15px] font-semibold text-gray-900 dark:text-gray-100">
        {day === today ? t('analysis.day.today') : formatDay(day, today)}
      </p>
      {stats ? (
        <>
          <p className="mt-1">
            {t('analysis.day.words', { total: stats.words.size })}
            {minutes > 0 && t('analysis.day.minutes', { total: minutes })}
          </p>
          {practices.slice(0, MAX_DICTIONARIES).map((practice) => (
            <p key={practice} className="mt-0.5">
              {practice}
            </p>
          ))}
          {mistakes.length > 0 && (
            <>
              <p className="mt-2.5 text-[13px] text-gray-500 dark:text-gray-400">{t('analysis.day.mistakes')}</p>
              <ul className="mt-1 flex flex-wrap gap-1">
                {mistakes.slice(0, MAX_WORDS).map(([word]) => (
                  <li key={word} className="max-w-full truncate rounded bg-white px-1.5 text-[13px] leading-6 dark:bg-gray-700">
                    {word}
                  </li>
                ))}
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
