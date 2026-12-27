import type { LineDraft } from './SentenceTyper'
import type { LineScore } from './totals'
import type { SentenceHint } from '@/store/sentenceAtom'
import type { ISentenceRecord, SentenceMistake, SentenceMode } from '@/utils/db/sentences'
import { toDay } from '@/utils/review/schedule'
import type { SentenceHistory } from '@/utils/review/sentences'
import { getDueSentences } from '@/utils/review/sentences'
import { safeStorage } from '@/utils/safeStorage'

/** How many sentences one part has. */
export const GROUP_LENGTH = 10

export type SessionPart = {
  name: 'review' | 'copy' | 'again' | 'retry' | 'single'
  mode: SentenceMode
  items: { word: string; dict: string }[]
}

export type SentenceResult = Pick<ISentenceRecord, 'correctCount' | 'wrongCount' | 'time' | 'mistakes'> & {
  /** Words that took much longer than the others, without a mistake. */
  slowWords: string[]
}

export type Session = {
  id: string
  dictId: string
  hint: SentenceHint
  day: number
  /** The words of the group, in the order of the dictionary. */
  group: string[]
  parts: SessionPart[]
  /** By `getItemKey`. */
  results: Record<string, SentenceResult | undefined>
  /** The place in all parts together. */
  index: number
  /** Whether the sentence there is typed, and only waits for the space after it. */
  isLineTyped?: boolean
  /** Whether it only repeats sentences of another session, and is not kept. */
  isRetry?: boolean
  /** Words to hide because of an earlier session, by the word of the sentence. */
  missedBefore?: Record<string, string[]>
}

export type SessionItem = { key: string; word: string; dict: string; mode: SentenceMode; part: number; indexInPart: number }

export const getItems = ({ parts }: Pick<Session, 'parts'>): SessionItem[] =>
  parts.flatMap(({ name, mode, items }, part) =>
    items.map((item, indexInPart) => ({ ...item, key: `${name}/${item.word}`, mode, part, indexInPart })),
  )

const createId = () => `${Date.now()}-${Math.random()}`

/** What to type now: the reviews first, then the new sentences in full, and again with hidden words. */
export function createSession(dictId: string, group: string[], hint: SentenceHint, history: SentenceHistory): Session {
  const session = { id: createId(), dictId, hint, day: toDay(new Date()), group, results: {}, index: 0 }
  const toItems = (words: string[]) => words.map((word) => ({ word, dict: dictId }))
  if (hint !== 'auto') return { ...session, parts: [{ name: 'single', mode: hint, items: toItems(group) }] }

  const due = getDueSentences(history)
    .slice(0, GROUP_LENGTH)
    .map(({ word, dict }) => ({ word, dict }))
  // The rest of a group from another day. A group that is chosen again after its end starts over.
  const rest = group.filter((word) => !history.finished.has(word))
  const dueWords = new Set(due.map(({ word }) => word))
  const fresh = toItems((rest.length > 0 ? rest : group).filter((word) => !dueWords.has(word)))
  const parts: SessionPart[] = [
    { name: 'review', mode: 'translation', items: due },
    { name: 'copy', mode: 'copy', items: fresh },
    { name: 'again', mode: 'cloze', items: fresh },
  ]
  return { ...session, parts: parts.filter(({ items }) => items.length > 0) }
}

/** Only the sentences with a mistake, once more. */
export function createRetry(session: Session, items: SessionPart['items']): Session {
  const { dictId, group, hint } = session
  const parts: SessionPart[] = [{ name: 'retry', mode: 'cloze', items }]
  const missedBefore = Object.fromEntries(items.map(({ word }) => [word, getMissedWords(session, word)]))
  return { id: createId(), dictId, group, hint, day: toDay(new Date()), parts, results: {}, index: 0, isRetry: true, missedBefore }
}

/** The words with a mistake in any part, so that the next time hides them too. */
export function getMissedWords({ results, missedBefore }: Session, word: string): string[] {
  const missed = Object.entries(results).flatMap(([key, result]) =>
    key.slice(key.indexOf('/') + 1) === word ? (result?.mistakes.map((mistake) => mistake.word.toLowerCase()) ?? []) : [],
  )
  return [...missed, ...(missedBefore?.[word] ?? [])]
}

export type TroubleWord = SentenceMistake & { isSlow?: boolean }

/** The words that the user did not get at once, worst first. */
export function getTroubleWords({
  results,
}: {
  results: Record<string, (LineScore & { slowWords?: string[] }) | undefined>
}): TroubleWord[] {
  const words = new Map<string, TroubleWord>()
  Object.values(results).forEach((result) => {
    result?.mistakes.forEach(({ word, count, isPeeked }) => {
      const old = words.get(word.toLowerCase())
      words.set(word.toLowerCase(), { word: old?.word ?? word, count: (old?.count ?? 0) + count, isPeeked: old?.isPeeked || isPeeked })
    })
  })
  Object.values(results).forEach((result) =>
    result?.slowWords?.forEach((word) => {
      if (!words.has(word.toLowerCase())) words.set(word.toLowerCase(), { word, count: 0, isSlow: true })
    }),
  )
  return Array.from(words.values()).sort((a, b) => b.count - a.count)
}

/** Slow is more than three times as slow as the other words of the sentence, and long enough to be a stop. */
export function getSlowWords(words: { word: string; time: number }[]): string[] {
  const speeds = words.filter(({ word }) => word.length > 1).map(({ word, time }) => ({ word, time, perLetter: time / word.length }))
  const median = speeds.map(({ perLetter }) => perLetter).sort((a, b) => a - b)[Math.floor(speeds.length / 2)] ?? 0
  return speeds.filter(({ time, perLetter }) => median > 0 && perLetter > median * 3 && time > 1500).map(({ word }) => word)
}

/* What the browser remembers between two visits. All of it can be lost without losing a record. */

const SESSIONS_KEY = 'sentenceSessions'
const PLACES_KEY = 'sentencePlaces'
const DRAFT_KEY = 'sentenceDraft'

function read<T>(getStorage: () => typeof safeStorage, key: string): T | undefined {
  try {
    return JSON.parse(getStorage().getItem(key) ?? 'null') ?? undefined
  } catch {
    return undefined
  }
}

function write(getStorage: () => typeof safeStorage, key: string, value: unknown) {
  try {
    if (value === undefined) getStorage().removeItem(key)
    else getStorage().setItem(key, JSON.stringify(value))
  } catch {
    // The storage of the tab is blocked or full. After a refresh, the sentence starts over.
  }
}

const local = () => safeStorage
const ofThisTab = () => sessionStorage

/** Each way to type has a session of its own, so that a look at another one does not start this one over. */
const sessionKey = ({ dictId, hint }: Pick<Session, 'dictId' | 'hint'>) => `${dictId}/${hint}`
const readSessions = () => read<Record<string, Session | undefined>>(local, SESSIONS_KEY) ?? {}

/** The unfinished session of today. */
export function readSession(dictId: string, hint: SentenceHint): Session | undefined {
  const session = readSessions()[sessionKey({ dictId, hint })]
  if (!session?.parts?.length || !session.results || !Array.isArray(session.group)) return undefined
  return session.day === toDay(new Date()) ? session : undefined
}

export function saveSession(session: Session) {
  const sessions = readSessions()
  const saved = sessions[sessionKey(session)]
  // Another tab can be in the same session.
  const results = saved?.id === session.id ? { ...saved.results, ...session.results } : session.results
  const others = Object.entries(sessions).filter(([, other]) => other?.day === session.day)
  write(local, SESSIONS_KEY, { ...Object.fromEntries(others), [sessionKey(session)]: { ...session, results } })
}

/** Returns whether the session was still open. Another tab can have ended it. */
export function endSession(session: Session): boolean {
  const sessions = readSessions()
  const key = sessionKey(session)
  if (sessions[key]?.id !== session.id) return false
  write(local, SESSIONS_KEY, { ...sessions, [key]: undefined })
  return true
}

/** Whether no more than half of the sentences were left out, as with an article. */
export const isMostlyTyped = (session: Session) => Object.values(session.results).filter(Boolean).length >= getItems(session).length / 2

/** The first word of the group that comes next. Groups go by a word, because a dictionary gets more sentences over time. */
export const readPlace = (dictId: string) => read<Record<string, string | undefined>>(local, PLACES_KEY)?.[dictId]
export const savePlace = (dictId: string, word: string) =>
  write(local, PLACES_KEY, { ...read<Record<string, string>>(local, PLACES_KEY), [dictId]: word })

type SavedDraft = LineDraft & { sessionId: string; index: number }

/** The mistakes in the current sentence. Each tab has its own. */
export const saveDraft = (draft: SavedDraft | undefined) => write(ofThisTab, DRAFT_KEY, draft)
export function readDraft(sessionId: string, index: number): LineDraft | undefined {
  const draft = read<SavedDraft>(ofThisTab, DRAFT_KEY)
  return draft?.sessionId === sessionId && draft.index === index && Array.isArray(draft.words) ? draft : undefined
}
