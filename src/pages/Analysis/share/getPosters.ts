import { formatDay, formatMonth, formatNumber, formatPercent, toDate } from '../format'
import type { Stats } from '../stats/collect'
import { getStage, getWeekday } from '../stats/collect'
import { isFinishedArticle } from '../stats/collectTexts'
import { getChapterLevel, getDayLevel, isPause } from '../stats/levels'
import {
  MIN_HABIT_DAYS,
  getHesitantWords,
  getKeyStats,
  getMixUps,
  getPracticedDictionaries,
  getSpeed,
  getTrend,
  getUsualHours,
  getWorst,
  hasKeyboardStats,
} from '../stats/summarize'
import type {
  BooksPoster,
  DaysPoster,
  DictPoster,
  DotsPoster,
  HoursPoster,
  KeyPoster,
  MixPoster,
  PausesPoster,
  SharePoster,
  SpeedPoster,
} from './posters'
import { MAX_BOOKS } from './posters'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import type { TFunction } from 'i18next'

const MAX_MONTHS = 12
/** A shelf with one or two books looks empty, and so does a picture with one or two words. */
const MIN_BOOKS = 3
const MIN_PAUSE_WORDS = 3
const MAX_PAUSE_WORDS = 5
/** In words per minute. */
const MIN_GAIN = 5
/** Someone who practices all day long has no hours of their own. */
const MIN_HOURS_SHARE = 1 / 3

/** The parts of the text of a picture, for those who do not see it. */
const join = (...parts: string[]) => parts.filter(Boolean).join(' ')

function getDotsPoster(kind: 'words' | 'sentences', stages: DotsPoster['stages'], t: TFunction): DotsPoster | undefined {
  if (stages.length === 0) return undefined
  const remembered = stages.filter((stage) => stage > 0).length
  const value = formatNumber(stages.length)
  const unit = t(`analysis.share.${kind}.unit`, { count: stages.length })
  const note =
    remembered > 0 ? t(`analysis.share.${kind}.remembered`, { total: formatNumber(remembered) }) : t(`analysis.share.${kind}.note`)
  return { kind, topic: t(`analysis.share.names.${kind}`), summary: join(value, unit, note), value, unit, note, stages }
}

/** From the month of the first practice, or the last twelve. */
function getDaysPoster({ days }: Stats, today: number, t: TFunction, year?: number): DaysPoster | undefined {
  if (days.size === 0) return undefined
  const getMonth = (day: number) => toDate(day).getUTCFullYear() * 12 + toDate(day).getUTCMonth()
  const first = Math.min(...Array.from(days.keys()))
  const count = Math.max(1, Math.min(MAX_MONTHS, getMonth(today) - getMonth(first) + 1))
  const months = Array.from({ length: count }, (_, index) => {
    const month = getMonth(today) - count + 1 + index
    const start = Date.UTC(Math.floor(month / 12), month % 12, 1) / 86_400_000
    const end = Date.UTC(Math.floor(month / 12), (month % 12) + 1, 1) / 86_400_000
    return {
      name: t('analysis.share.days.month', { month: (month % 12) + 1, name: formatMonth(start) }),
      offset: getWeekday(start),
      levels: Array.from({ length: end - start }, (_, i) => getDayLevel(days.get(start + i)?.letters ?? 0)),
      futureFrom: today - start + 1,
    }
  })
  const value = formatNumber(days.size)
  const unit = t('analysis.share.days.unit', { count: days.size })
  const note = year ? t('yearReview.pictures.days', { year }) : t('analysis.share.days.note', { date: formatDay(first, today) })
  return { kind: 'days', topic: t('analysis.share.names.days'), summary: join(value, unit, note), value, unit, note, months }
}

const getPartOfDay = (hour: number) =>
  hour < 5 ? 'dawn' : hour < 8 ? 'early' : hour < 11 ? 'morning' : hour < 13 ? 'noon' : hour < 18 ? 'afternoon' : 'evening'
/** On a clock of 12 hours, which the part of the day stands before in Chinese. */
const toClock = (hour: number) => (hour > 12 ? hour - 12 : hour)

function getHoursPoster(stats: Stats, t: TFunction, isEnglish: boolean, year?: number): HoursPoster | undefined {
  if (stats.days.size < MIN_HABIT_DAYS) return undefined
  const { start, end, share } = getUsualHours(stats)
  if (share < MIN_HOURS_SHARE) return undefined
  // From 10 to 1 needs another part of the day for its end.
  const endPart = start < 12 && end > 12 ? t(`analysis.share.hours.parts.${getPartOfDay(end)}`) : ''
  const title = t('analysis.share.hours.title', {
    returnObjects: true,
    part: t(`analysis.share.hours.parts.${getPartOfDay(start)}`),
    start: isEnglish ? start : toClock(start),
    end: isEnglish ? end : `${endPart} ${toClock(end)}`,
  }) as string[]
  const shown = formatPercent(share)
  const note = year ? t('yearReview.pictures.hours', { year, share: shown }) : t('analysis.share.hours.note', { share: shown })
  const counts = Array.from({ length: 24 }, (_, hour) => stats.hours.reduce((sum, day) => sum + day[hour], 0))
  return { kind: 'hours', topic: t('analysis.share.names.hours'), summary: join(...title, note), title, note, counts, start, end }
}

/** Only for a gain that is worth a picture. The page already names a smaller one. */
function getSpeedPoster(stats: Stats, t: TFunction, year?: number): SpeedPoster | undefined {
  const trend = getTrend(stats)
  if (!trend?.isFaster) return undefined
  const [first, recent] = [trend.first, trend.recent].map((week) => Math.round(getSpeed(week)))
  if (recent - first < MIN_GAIN) return undefined
  const value = `+${recent - first}`
  const note = year ? t('yearReview.pictures.speed', { year }) : t('analysis.share.speed.note')
  return {
    kind: 'speed',
    topic: t('analysis.share.names.speed'),
    summary: join(value, 'WPM', note),
    value,
    unit: 'WPM',
    note,
    speeds: trend.weeks.map(getSpeed),
    first,
    recent,
  }
}

/** Of one dictionary: the chosen one, else the last one that is finished, else the last one. */
function getDictPoster(stats: Stats, dictId: string | undefined, t: TFunction): DictPoster | undefined {
  const ids = getPracticedDictionaries(stats)
  const isFinished = (id: string) => (stats.chapters.get(id)?.size ?? 0) >= idDictionaryMap[id].chapterCount
  const id = ids.find((id) => id === dictId) ?? ids.find(isFinished) ?? ids[0]
  const chapters = id === undefined ? undefined : stats.chapters.get(id)
  if (!chapters) return undefined
  const dictionary = idDictionaryMap[id]
  const total = dictionary.chapterCount
  const name = getDictionaryName(dictionary)
  const status = isFinished(id) ? t('analysis.share.dict.finished') : t('analysis.share.dict.done', { count: chapters.size })
  const note = t(isFinished(id) ? 'analysis.share.dict.all' : 'analysis.share.dict.of', { total })
  const levels = Array.from({ length: total }, (_, chapter) => {
    const share = chapters.get(chapter)
    return share === undefined ? undefined : getChapterLevel(share)
  })
  return { kind: 'dict', topic: t('analysis.share.names.dict'), summary: join(name, status, note), name, status, note, levels }
}

function getKeyPoster(stats: Stats, t: TFunction): KeyPoster | undefined {
  const worst = getWorst(Array.from(getKeyStats(stats)), 'missRate')
  if (!worst || !hasKeyboardStats(stats)) return undefined
  const letter = worst.key.toUpperCase()
  const title = [t('analysis.share.key.title', { key: letter })]
  const note = t('analysis.share.key.note', { key: letter, total: Math.max(1, Math.round(worst.value * 100)) })
  return { kind: 'key', topic: t('analysis.share.fingers'), summary: join(...title, note), title, note, letter }
}

function getMixPoster(stats: Stats, t: TFunction, year?: number): MixPoster | undefined {
  const [mixUp] = getMixUps(stats, 1)
  if (!mixUp || !hasKeyboardStats(stats)) return undefined
  const [expected, typed] = [mixUp.expected.toUpperCase(), mixUp.typed.toUpperCase()]
  const title = t('analysis.share.mix.title', { returnObjects: true, expected, typed }) as string[]
  const total = formatNumber(mixUp.count)
  const note = year ? t('yearReview.pictures.mix', { year, total }) : t('analysis.share.mix.note', { total })
  return { kind: 'mix', topic: t('analysis.share.fingers'), summary: join(...title, note), title, note, expected, typed }
}

function getPausesPoster(stats: Stats, t: TFunction): PausesPoster | undefined {
  const rhythms = getHesitantWords(stats, MAX_PAUSE_WORDS, { withPrivate: false })
  if (rhythms.length < MIN_PAUSE_WORDS) return undefined
  const words = rhythms.map(({ word, times, usual }) => {
    const parts = ['']
    const pauses: number[] = []
    Array.from(word).forEach((letter, i) => {
      if (i > 0 && isPause(times[i - 1], usual)) {
        pauses.push(times[i - 1])
        parts.push('')
      }
      parts[parts.length - 1] += letter
    })
    return { parts, pauses }
  })
  const title = t('analysis.share.pauses.title', { returnObjects: true }) as string[]
  return {
    kind: 'pauses',
    topic: t('analysis.share.fingers'),
    summary: join(...title, ...rhythms.map(({ word }) => word)),
    title,
    words,
  }
}

function getBooksPoster({ texts }: Stats, t: TFunction, isEnglish: boolean): BooksPoster | undefined {
  const finished = texts.articles.filter(isFinishedArticle)
  if (finished.length < MIN_BOOKS) return undefined
  const value = formatNumber(finished.length)
  const unit = t('analysis.share.books.unit')
  const note = finished.length > MAX_BOOKS ? t('analysis.share.books.recent', { total: MAX_BOOKS }) : t('analysis.share.books.note')
  return {
    kind: 'books',
    topic: t('analysis.share.names.books'),
    summary: join(value, unit, note),
    value,
    unit,
    note,
    // The one that was typed last comes first there, and stands last on the shelf.
    books: finished
      .slice(0, MAX_BOOKS)
      .reverse()
      .map(({ name, nameZh, lineCount }) => ({
        // Only a text of the library has a Chinese name. The name of a pasted one is private.
        name: (nameZh && (isEnglish ? name : nameZh)) || '',
        lineCount: lineCount ?? 0,
      })),
  }
}

type Options = {
  /** The dictionary for its picture. */
  dictId?: string
  /** The records are of this year only, and the texts say so. */
  year?: number
}

/** Every picture that the data is enough for, by the same rules as the page. */
export function getPosters(stats: Stats, today: number, t: TFunction, language: string, { dictId, year }: Options = {}): SharePoster[] {
  const isEnglish = language === 'en'
  return [
    getDotsPoster('words', stats.words.map(getStage), t),
    getDaysPoster(stats, today, t, year),
    getHoursPoster(stats, t, isEnglish, year),
    getSpeedPoster(stats, t, year),
    getDictPoster(stats, dictId, t),
    getKeyPoster(stats, t),
    getMixPoster(stats, t, year),
    getPausesPoster(stats, t),
    getBooksPoster(stats, t, isEnglish),
    getDotsPoster(
      'sentences',
      stats.texts.sentences.map(({ stage }) => stage),
      t,
    ),
  ].filter((poster): poster is SharePoster => poster !== undefined)
}
