import type { CardState } from './schedule'
import { getRecallChance } from './schedule'

/** `review`: it is due. `met`: typed in a chapter, but never asked. `fresh`: not seen here yet. */
export type PlanKind = 'review' | 'met' | 'fresh'
export type AskedAs = 'look' | 'spell'

type NamedWord = {
  word: string
  dict: string
  /** The other dictionaries where it was practiced. */
  otherDicts?: string[]
}

export type StudiedWord = NamedWord & {
  /** Missing for a word that was only typed while it was in view. */
  state?: CardState
  /** The first day that it was typed on in a chapter. Missing for a word that only the cards know. */
  firstDay?: number
  /** The last day of practice in a chapter. */
  lastPracticeDay?: number
  mistakeCount: number
  /** The first day that the user was asked for it. */
  learnedDay?: number
  /**
   * For a word of an article, which was typed from memory on the day that the user met it: the day after. The user was told
   * that it comes then, so it is a review and takes no place of a new word.
   */
  promisedDay?: number
  /** Whether it is one of the words that the user has chosen to learn: of the dictionary, or of the word book. */
  isWanted?: boolean
  /** The last answer of today on a card. */
  today?: { isRecalled: boolean; askedAs: AskedAs; isFirstDay: boolean }
  /** What the typing from memory in a chapter has done of the work of today: a new word, or one that was due. */
  dictated?: 'new' | 'review'
}

export type PlanWord = NamedWord & {
  kind: PlanKind
  state?: CardState
  /** Forgotten today, and not remembered since then. How it was asked. */
  again?: AskedAs
}

type PlanOptions = {
  studied: readonly StudiedWord[]
  /** The words that the user has not met, in the order to learn them. */
  fresh: readonly NamedWord[]
  today: number
  newPerDay: number
  /** The user has done all of today, and wants more. */
  isMore?: boolean
}

export type Plan = {
  words: PlanWord[]
  reviewCount: number
  newCount: number
  /** So many words are due that no new ones come. */
  isBehind: boolean
  /** Words that are due and are not in the plan. */
  leftCount: number
}

/**
 * How many reviews come on a day at most, for each new word a day. A user who comes every day has about 5, and new words get
 * fewer from there on, down to one or two. With many more due, after a long break, none come until it is over.
 */
const REVIEWS_PER_NEW_WORD = 7
const USUAL_REVIEWS_PER_NEW_WORD = 5
const TOO_MANY_REVIEWS_PER_NEW_WORD = 10
const MIN_SHARE = 0.2
/** How many reviews or new words come at once after the ones of the day. */
const MORE_REVIEWS = 20
export const MORE_NEW_WORDS = 10

const isPromised = ({ promisedDay }: StudiedWord, today: number) => promisedDay !== undefined && promisedDay <= today

export const isDone = ({ today }: StudiedWord) => today?.isRecalled === true

/** The words that are due, with the ones first that the user most likely still knows: after a long break, these can still be saved. */
export function sortDue(words: readonly StudiedWord[], today: number): (StudiedWord & { state: CardState })[] {
  return words
    .flatMap((word) =>
      word.state && !word.today && word.state.dueDay <= today
        ? [{ word: { ...word, state: word.state }, chance: getRecallChance(word.state, today) }]
        : [],
    )
    .sort((a, b) => b.chance - a.chance)
    .map(({ word }) => word)
}

/** How many new words a day has, with this many reviews on it, done or not. It stays the same while the user does them. */
export function countNewWords(newPerDay: number, reviewCount: number): number {
  const load = reviewCount / newPerDay
  if (load > TOO_MANY_REVIEWS_PER_NEW_WORD) return 0
  const share = (REVIEWS_PER_NEW_WORD - load) / (REVIEWS_PER_NEW_WORD - USUAL_REVIEWS_PER_NEW_WORD)
  return Math.max(Math.ceil(newPerDay * MIN_SHARE), Math.min(newPerDay, Math.round(newPerDay * share)))
}

/** How much of the new words a day is left after so many days, for a user who comes every day. It comes from a simulation of a year. */
const NEW_WORD_SHARES = [
  { until: 30, share: 1 },
  { until: 60, share: 0.85 },
  { until: 90, share: 0.72 },
  { until: 210, share: 0.57 },
  { until: Infinity, share: 0.4 },
]
/** The speed is the one of so many days, once there are enough of them. */
const SPEED_DAYS = 14
const MIN_SPEED_DAYS = 7
/** On fewer days than this, the user has only tried it, or has not been here for a while. */
const MIN_LEARNING_DAYS = 5

/** In how many days all words are learned. `isMeasured` says that it goes on as in the last days. */
export function estimateDays(studied: readonly StudiedWord[], leftCount: number, newPerDay: number, today: number) {
  const days = studied.flatMap(({ learnedDay }) => (learnedDay !== undefined && learnedDay > today - SPEED_DAYS ? [learnedDay] : []))
  // After a long break, the speed is the one since the user has come back.
  const length = days.reduce((max, day) => Math.max(max, today - day + 1), 0)
  const recentCount = days.length
  if (length >= MIN_SPEED_DAYS && new Set(days).size >= MIN_LEARNING_DAYS)
    return { days: Math.ceil((leftCount * length) / recentCount), isMeasured: true }

  let left = leftCount
  let start = 0
  for (const { until, share } of NEW_WORD_SHARES) {
    const perDay = newPerDay * share
    if (left <= perDay * (until - start)) return { days: Math.ceil(start + left / perDay), isMeasured: false }
    left -= perDay * (until - start)
    start = until
  }
  return { days: 0, isMeasured: false }
}

/** The new words spread over the reviews, so that neither comes in one block. */
function mix<T>(reviews: readonly T[], news: readonly T[]): T[] {
  const total = reviews.length + news.length
  const words: T[] = []
  let newCount = 0
  for (let i = 0; i < total; i++) {
    const isNew = newCount < news.length && (i - newCount >= reviews.length || (newCount + 0.5) / news.length <= (i + 0.5) / total)
    words.push(isNew ? news[newCount++] : reviews[i - newCount])
  }
  return words
}

/** The words that were only typed while they were in view, the last ones first. On the first day, it is too soon to ask. */
const sortMet = (words: readonly StudiedWord[], today: number) =>
  words
    .filter((word) => !word.state && !word.today && (word.firstDay ?? today) < today)
    .sort((a, b) => (b.lastPracticeDay ?? 0) - (a.lastPracticeDay ?? 0) || b.mistakeCount - a.mistakeCount)

/**
 * Some words to review outside of the plan of the day, for the end of a chapter: the ones that are due, and then the ones that
 * were never asked. Without the limits of the day, and without the words that were asked on cards today.
 */
export function pickReviews(studied: readonly StudiedWord[], today: number, count: number, exclude: ReadonlySet<string>): PlanWord[] {
  const toWord = ({ word, dict, otherDicts, state }: StudiedWord): PlanWord => ({
    word,
    dict,
    otherDicts,
    state,
    kind: state ? 'review' : 'met',
  })
  return [...sortDue(studied, today), ...sortMet(studied, today)]
    .filter(({ word }) => !exclude.has(word))
    .slice(0, count)
    .map(toWord)
}

/** What there is to do now. Everything that was answered today is taken off, so it is the rest of the day after a break. */
export function makePlan({ studied, fresh, today, newPerDay, isMore = false }: PlanOptions): Plan {
  const unasked = sortMet(studied, today)
  const met = unasked.filter((word) => !isPromised(word, today))
  const due: StudiedWord[] = [...unasked.filter((word) => isPromised(word, today)), ...sortDue(studied, today)]
  const answered = studied.filter((word) => word.today)
  // A word that was typed from memory in a chapter is done too. When it was wrong, it comes back tomorrow and not today.
  const dictated = studied.filter((word) => !word.today && word.dictated)
  const isNewToday = (word: StudiedWord) => !isPromised(word, today) && (word.today ? word.today.isFirstDay : word.dictated === 'new')
  const doneToday = [...answered, ...dictated]
  const newToday = doneToday.filter(isNewToday).length
  const reviewedToday = doneToday.length - newToday

  const maxReviews = newPerDay * REVIEWS_PER_NEW_WORD
  const newWords = countNewWords(newPerDay, due.length + reviewedToday)
  const reviewRoom = isMore ? MORE_REVIEWS : Math.max(0, maxReviews - reviewedToday)
  const newRoom = isMore ? (due.length > 0 ? 0 : MORE_NEW_WORDS) : Math.max(0, newWords - newToday)

  const again = answered
    .filter((word) => !isDone(word))
    .map(({ word, dict, otherDicts, state, today }): PlanWord => ({ word, dict, otherDicts, state, kind: 'review', again: today?.askedAs }))
  const reviews = due.slice(0, reviewRoom).map(({ word, dict, otherDicts, state }): PlanWord => ({
    word,
    dict,
    otherDicts,
    state,
    kind: 'review',
  }))
  const toMet = ({ word, dict, otherDicts }: StudiedWord): PlanWord => ({ word, dict, otherDicts, kind: 'met' })
  // What the user has chosen comes first. There, a word from the chapters goes before the others: the user has begun with it.
  const news = [
    ...met.filter(({ isWanted }) => isWanted).map(toMet),
    ...fresh.map(({ word, dict }): PlanWord => ({ word, dict, kind: 'fresh' })),
    ...met.filter(({ isWanted }) => !isWanted).map(toMet),
  ].slice(0, newRoom)
  return {
    words: [...again, ...mix(reviews, news)],
    reviewCount: again.length + reviews.length,
    newCount: news.length,
    isBehind: !isMore && newWords === 0,
    leftCount: due.length - reviews.length,
  }
}

/** How many other words come before a forgotten one is asked again. */
export const AGAIN_AFTER = 3

/** The queue after the first word was forgotten. */
export function putBack<T>(queue: readonly T[], word: T): T[] {
  const rest = queue.slice(1)
  return [...rest.slice(0, AGAIN_AFTER), word, ...rest.slice(AGAIN_AFTER)]
}
