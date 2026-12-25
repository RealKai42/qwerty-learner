import { formatDuration, formatNumber } from '../format'
import type { Stats } from '../stats/collect'
import { getDayLevel } from '../stats/levels'
import { getPosters } from './getPosters'
import type { DaysPoster, Poster, PosterKind, YearPoster } from './posters'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import type { TFunction } from 'i18next'

/** A review needs something to look back on. */
export const MIN_YEAR_DAYS = 7
const MIN_YEAR_CHAPTERS = 10
/** The best news comes first, and the funny one last. */
const ORDER: PosterKind[] = ['days', 'words', 'hours', 'dict', 'speed', 'books', 'mix']

/** The pictures of one year, from the records of this year only. */
export function getYearPosters(stats: Stats, year: number, today: number, t: TFunction, language: string): Poster[] {
  if (stats.days.size < MIN_YEAR_DAYS) return []
  const start = Date.UTC(year, 0, 1) / 86_400_000
  const end = Date.UTC(year, 11, 31) / 86_400_000
  const lastDay = Math.min(today, end)
  const dictIds = Array.from(stats.chapters).sort((a, b) => b[1].size - a[1].size)
  const [mainDict, mainChapters] = dictIds[0] ?? []
  const posters = getPosters(stats, lastDay, t, language, mainDict)
  const kinds = ORDER.filter((kind) => kind !== 'dict' || (mainChapters?.size ?? 0) >= MIN_YEAR_CHAPTERS)
  if (stats.words.length === 0) kinds[1] = 'sentences'
  const topic = (name: string) => `${year} · ${name}`
  const shown = kinds.flatMap((kind) => posters.find((poster) => poster.kind === kind) ?? [])
  const withTexts = shown.map((poster): Poster => {
    const named = { ...poster, topic: topic(t(`analysis.share.names.${poster.kind as 'days'}`)) }
    if (named.kind === 'days') return { ...named, note: `${year} 年里，有练习的日子` } as DaysPoster
    if (named.kind === 'speed') return { ...named, note: `${year} 年，打单词快了这么多` }
    if (named.kind === 'hours') return { ...named, note: `${year} 年，${named.note}` }
    if (named.kind === 'mix') return { ...named, note: named.note?.replace('到今天，', `${year} 年，`) }
    return named
  })
  const days = Array.from(stats.days.values())
  const letters = days.reduce((sum, day) => sum + day.letters, 0)
  const seconds = days.reduce((sum, day) => sum + day.seconds, 0)
  const summary: YearPoster = {
    kind: 'year',
    topic: '我的年度回顾',
    summary: `${year}`,
    levels: Array.from({ length: end - start + 1 }, (_, i) => getDayLevel(stats.days.get(start + i)?.letters ?? 0)),
    futureFrom: lastDay - start + 1,
    note: '一格是一天，越亮练得越多',
    figures: [
      { value: formatNumber(stats.days.size), unit: '天' },
      ...(stats.words.length > 0 ? [{ value: formatNumber(stats.words.length), unit: '个单词' }] : []),
      seconds >= 3600
        ? { ...formatDuration(seconds), value: formatDuration(seconds).value.replace('.0', '') }
        : { value: formatNumber(letters), unit: '个字母' },
    ],
    last: mainDict && idDictionaryMap[mainDict] ? { label: '练得最多', value: getDictionaryName(idDictionaryMap[mainDict]) } : undefined,
  }
  return [...withTexts, summary]
}
