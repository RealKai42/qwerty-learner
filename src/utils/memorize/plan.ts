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
  /** The last answer of today on a card. */
  today?: { isRecalled: boolean; askedAs: AskedAs; isFirstDay: boolean }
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

/** With this many reviews for each new word a day, a user who comes every day is never behind. The average is about 5. */
const REVIEWS_PER_NEW_WORD = 7
/** How many reviews or new words come at once after the ones of the day. */
const MORE_REVIEWS = 20
export const MORE_NEW_WORDS = 10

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

/** How many new words may still come today. `newToday` were asked on cards for the first time today. */
export const countNewRoom = ({ newPerDay, newToday, isBehind }: { newPerDay: number; newToday: number; isBehind: boolean }): number =>
  isBehind ? 0 : Math.max(0, newPerDay - newToday)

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

/** What there is to do now. Everything that was answered today is taken off, so it is the rest of the day after a break. */
export function makePlan({ studied, fresh, today, newPerDay, isMore = false }: PlanOptions): Plan {
  const due = sortDue(studied, today)
  const met = studied
    .filter((word) => !word.state && !word.today && (word.firstDay ?? today) < today)
    .sort((a, b) => (b.lastPracticeDay ?? 0) - (a.lastPracticeDay ?? 0) || b.mistakeCount - a.mistakeCount)
  const answered = studied.filter((word) => word.today)
  const newToday = answered.filter((word) => word.today?.isFirstDay).length
  const reviewedToday = answered.length - newToday

  const maxReviews = newPerDay * REVIEWS_PER_NEW_WORD
  const isBehind = !isMore && due.length + reviewedToday > maxReviews
  const reviewRoom = isMore ? MORE_REVIEWS : Math.max(0, maxReviews - reviewedToday)
  const newRoom = isMore ? (due.length > 0 ? 0 : MORE_NEW_WORDS) : countNewRoom({ newPerDay, newToday, isBehind })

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
  // A word from the chapters comes first. The user has begun with it already.
  const news = [
    ...met.map(({ word, dict, otherDicts }): PlanWord => ({ word, dict, otherDicts, kind: 'met' })),
    ...fresh.map(({ word, dict }): PlanWord => ({ word, dict, kind: 'fresh' })),
  ].slice(0, newRoom)
  return {
    words: [...again, ...mix(reviews, news)],
    reviewCount: again.length + reviews.length,
    newCount: news.length,
    isBehind,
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
