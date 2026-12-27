import { formatDuration, formatNumber } from '../format'
import type { Stats } from '../stats/collect'
import { isFinishedArticle } from '../stats/collectTexts'
import { getDayLevel } from '../stats/levels'
import { getPracticedDictionaries } from '../stats/summarize'
import { getPosters } from './getPosters'
import type { Poster, PosterKind, YearPoster } from './posters'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { REVIEW_YEAR, YEAR_END, YEAR_START, getReviewDay } from '@/utils/yearReview'
import type { TFunction } from 'i18next'

/** With fewer chapters, the picture of a dictionary shows how much is left. */
const MIN_CHAPTERS = 10
/** The mistakes have only one picture, the one that makes people smile. */
const ORDER: PosterKind[] = ['days', 'words', 'sentences', 'hours', 'dict', 'speed', 'books', 'mix']

/** The one with the most finished chapters. Of two with as many, the one practiced last. */
function getMainDictionary(stats: Stats): string | undefined {
  const getCount = (id: string) => stats.chapters.get(id)?.size ?? 0
  return getPracticedDictionaries(stats).reduce<string | undefined>(
    (best, id) => (best === undefined || getCount(id) > getCount(best) ? id : best),
    undefined,
  )
}

function getYearPoster(stats: Stats, lastDay: number, t: TFunction, dictId?: string): YearPoster {
  const seconds = Array.from(stats.days.values()).reduce((sum, day) => sum + day.seconds, 0)
  const { value, unit } = formatDuration(seconds)
  const [words, sentences] = [stats.words.length, stats.texts.sentences.length]
  const articles = stats.texts.articles.filter(isFinishedArticle).length
  const figures = [
    { value: formatNumber(stats.days.size), unit: t('analysis.share.days.unit', { count: stats.days.size }) },
    ...(words > 0
      ? [{ value: formatNumber(words), unit: t('analysis.share.words.unit', { count: words }) }]
      : sentences > 0
        ? [{ value: formatNumber(sentences), unit: t('analysis.share.sentences.unit', { count: sentences }) }]
        : articles > 0
          ? [{ value: formatNumber(articles), unit: t('yearReview.summary.articles', { count: articles }) }]
          : []),
    // A few words without a finished chapter are no time to speak of.
    ...(seconds >= 60 ? [{ value: value.replace(/\.0$/, ''), unit }] : []),
  ]
  const note = t('yearReview.summary.note')
  const most = dictId ? { label: t('yearReview.summary.most'), name: getDictionaryName(idDictionaryMap[dictId]) } : undefined
  return {
    kind: 'year',
    topic: t('yearReview.summary.topic'),
    summary: [REVIEW_YEAR, ...figures.map(({ value, unit }) => `${value} ${unit}`), most && `${most.label} ${most.name}`]
      .filter(Boolean)
      .join(' '),
    levels: Array.from({ length: YEAR_END - YEAR_START + 1 }, (_, index) => getDayLevel(stats.days.get(YEAR_START + index)?.letters ?? 0)),
    futureFrom: lastDay - YEAR_START + 1,
    note,
    figures,
    most,
  }
}

/** The pictures of the review, from the records of its year only. The last one sums it up. */
export function getYearPosters(stats: Stats, today: number, t: TFunction, language: string): Poster[] {
  const lastDay = getReviewDay(today)
  const dictId = getMainDictionary(stats)
  const chapterCount = dictId ? (stats.chapters.get(dictId)?.size ?? 0) : 0
  const hasDictionary = dictId !== undefined && chapterCount >= Math.min(MIN_CHAPTERS, idDictionaryMap[dictId].chapterCount)

  const posters = getPosters(stats, lastDay, t, language, { dictId, year: REVIEW_YEAR }).filter(
    // The sentences stand in for the words of someone who only types sentences.
    ({ kind }) => (kind !== 'dict' || hasDictionary) && (kind !== 'sentences' || stats.words.length === 0),
  )
  return [
    ...ORDER.flatMap((kind) => posters.find((poster) => poster.kind === kind) ?? []).map((poster) => ({
      ...poster,
      topic: t('yearReview.pictures.topic', { year: REVIEW_YEAR, name: t(`analysis.share.names.${poster.kind}`) }),
    })),
    getYearPoster(stats, lastDay, t, dictId),
  ]
}
