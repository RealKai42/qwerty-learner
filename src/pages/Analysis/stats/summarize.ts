import type { Stats, WeekStats } from './collect'
import { isPause } from './levels'
import type { LanguageType } from '@/typings'
import { isKnownWord } from '@/utils/db/known-words'
import type { WordSchedule } from '@/utils/review/schedule'

/** A trend needs this many weeks with practice. */
const MIN_WEEKS = 4
/** One quick word would make the fastest week. A chapter has 20 words. */
export const MIN_WEEK_WORDS = 20
/** Rarer than this, a letter says little about the typing. */
const MIN_LETTERS = 30
const MIN_MISTAKES = 3

export const getSpeed = ({ words, seconds }: WeekStats) => (words / seconds) * 60
export const getAccuracy = ({ correct, wrong }: WeekStats) => (correct + wrong > 0 ? correct / (correct + wrong) : 1)

const sumWeeks = (weeks: WeekStats[]) =>
  weeks.reduce((sum, week) => ({
    words: sum.words + week.words,
    seconds: sum.seconds + week.seconds,
    correct: sum.correct + week.correct,
    wrong: sum.wrong + week.wrong,
  }))

/** Weeks differ by about this much anyway, in words per minute and in the share of right keys. */
const MIN_SPEED_GAIN = 2
const MIN_ACCURACY_GAIN = 0.005

export type Trend = {
  weeks: (WeekStats & { day: number })[]
  first: WeekStats
  recent: WeekStats
  length: number
  isFaster: boolean
  isMoreAccurate: boolean
}

/** The weeks with enough practice, and the first and the last month of them. */
export function getTrend({ weeks: weekMap }: Stats): Trend | undefined {
  const weeks = Array.from(weekMap, ([day, week]) => ({ day, ...week }))
    .filter(({ words }) => words >= MIN_WEEK_WORDS)
    .sort((a, b) => a.day - b.day)
  if (weeks.length < MIN_WEEKS) return undefined
  // The two do not overlap.
  const length = Math.min(4, Math.floor(weeks.length / 2))
  const first = sumWeeks(weeks.slice(0, length))
  const recent = sumWeeks(weeks.slice(-length))
  return {
    weeks,
    first,
    recent,
    length,
    isFaster: Math.round(getSpeed(recent)) - Math.round(getSpeed(first)) >= MIN_SPEED_GAIN,
    isMoreAccurate: getAccuracy(recent) - getAccuracy(first) >= MIN_ACCURACY_GAIN,
  }
}

export type KeyStat = { typed: number; missed: number; missRate: number; time: number }

export function getKeyStats({ letters }: Stats): Map<string, KeyStat> {
  return new Map(
    Array.from(letters)
      .filter(([, { typed }]) => typed >= MIN_LETTERS)
      .map(([letter, { typed, missed, times }]) => [letter, { typed, missed, missRate: missed / (typed + missed), time: times.median }]),
  )
}

export const FINGERS = ['qaz', 'wsx', 'edc', 'rfvtgb', 'yhnujm', 'ik', 'ol', 'p']

const MIN_KEYS = 8

/** With fewer keys than this, there is nothing to say about the fingers. */
export const hasKeyboardStats = (stats: Stats) => getKeyStats(stats).size >= MIN_KEYS

/** By the usual touch typing. The records do not know the real finger. A finger with too few letters has no stats. */
export function getFingerStats({ letters }: Stats): (KeyStat | undefined)[] {
  return FINGERS.map((keys) => {
    const stats = Array.from(keys).flatMap((key) => letters.get(key) ?? [])
    const typed = stats.reduce((sum, item) => sum + item.typed, 0)
    const missed = stats.reduce((sum, item) => sum + item.missed, 0)
    const time = stats.reduce((sum, item) => sum + item.times.median * item.typed, 0)
    return typed < MIN_LETTERS ? undefined : { typed, missed, missRate: missed / (typed + missed), time: time / typed }
  })
}

/** The one with the most mistakes for its use, or the slowest one. One or two mistakes are chance. */
export function getWorst<K>(stats: [K, KeyStat | undefined][], mode: 'missRate' | 'time'): { key: K; value: number } | undefined {
  let worst: { key: K; value: number } | undefined
  for (const [key, stat] of stats) {
    if (!stat || (mode === 'missRate' && stat.missed < MIN_MISTAKES)) continue
    if (!worst || stat[mode] > worst.value) worst = { key, value: stat[mode] }
  }
  return worst
}

export function getMixUps({ mixUps }: Stats, length: number) {
  return Array.from(mixUps, ([keys, count]) => ({ expected: keys[0], typed: keys[1], count }))
    .filter(({ count }) => count >= MIN_MISTAKES)
    .sort((a, b) => b.count - a.count)
    .slice(0, length)
}

/** The fastest and the slowest pairs of letters. */
export function getPairs({ pairs }: Stats, length: number) {
  const sorted = Array.from(pairs)
    .filter(([, times]) => times.total >= MIN_LETTERS)
    .map(([pair, times]) => ({ pair, time: times.median }))
    .sort((a, b) => a.time - b.time)
  return sorted.length < length * 4 ? undefined : { fast: sorted.slice(0, length), slow: sorted.slice(-length).reverse() }
}

export type Rhythm = { word: string; times: number[]; usual: number; longest: number }

/** The words with the longest pause inside. Without the private ones, they can be shared. */
export function getHesitantWords({ rhythms }: Stats, length: number, { withPrivate = true } = {}): Rhythm[] {
  const words = Array.from(rhythms)
    .filter(([, { count, isPrivate }]) => count >= 2 && (withPrivate || !isPrivate))
    .map(([word, { sums, count }]) => {
      const times = sums.map((sum) => sum / count)
      const usual = [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)]
      return { word, times, usual, longest: Math.max(...times) }
    })
    .filter(({ usual, longest }) => isPause(longest, usual))
    .sort((a, b) => b.longest - b.usual - (a.longest - a.usual))
  // Words of one family, such as inferior and inferiority, share their pause.
  const starts = new Set<string>()
  return words
    .filter(({ word }) => {
      const start = word.slice(0, 4).toLowerCase()
      return !starts.has(start) && starts.add(start)
    })
    .slice(0, length)
}

/** The words to practice again, most mistakes first. All of them share a language, because typing rules belong to a language. */
export function getMistakenWords({ words }: Stats, preferred: LanguageType, length: number): WordSchedule[] {
  const mistaken = words
    .filter(
      ({ word, language, mistakeCount, step }) =>
        mistakeCount > 0 && step < 4 && !isKnownWord({ name: word, trans: [], usphone: '', ukphone: '' }, language),
    )
    .sort((a, b) => b.mistakeCount - a.mistakeCount || b.lastDay - a.lastDay)
  const language = mistaken.some((item) => item.language === preferred) ? preferred : mistaken[0]?.language
  return mistaken.filter((item) => item.language === language).slice(0, length)
}

/** The dictionaries with finished chapters, the one practiced last first. */
export function getPracticedDictionaries({ days, chapters }: Stats): string[] {
  const lastDays = new Map<string, number>()
  days.forEach(({ chapters }, day) => chapters.forEach((_, dict) => lastDays.set(dict, Math.max(day, lastDays.get(dict) ?? day))))
  return Array.from(chapters.keys()).sort((a, b) => (lastDays.get(b) ?? 0) - (lastDays.get(a) ?? 0))
}

/** Before this many days with practice, the hours are no habit. */
export const MIN_HABIT_DAYS = 7

/** The three hours in a row with the most words. */
export function getUsualHours({ hours }: Stats) {
  const counts = Array.from({ length: 24 }, (_, hour) => hours.reduce((sum, day) => sum + day[hour], 0))
  const total = counts.reduce((sum, count) => sum + count, 0)
  let best = { start: 0, count: -1 }
  for (let start = 0; start + 3 <= 24; start++) {
    const count = counts[start] + counts[start + 1] + counts[start + 2]
    // It starts with practice, also when the words of a new user are all in one hour.
    if (counts[start] > 0 && count > best.count) best = { start, count }
  }
  // All words are from 22 or 23 o'clock.
  if (best.count < 0) best = { start: 21, count: total }
  return { start: best.start, end: best.start + 3, share: total > 0 ? best.count / total : 0 }
}
