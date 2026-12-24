import { createRetry, createSession, endSession, getItems, readPlace, readSession, savePlace } from './session'
import type { Session, SessionPart } from './session'
import type { Sentence, SentenceBook } from './useSentences'
import { loadSentences } from './useSentences'
import { idDictionaryMap } from '@/resources/dictionary'
import { currentPlaceAtom } from '@/store/dictPlaceAtom'
import type { SentenceHint } from '@/store/sentenceAtom'
import { readSentences } from '@/utils/db/sentences'
import type { SentenceHistory } from '@/utils/review/sentences'
import { toHistory } from '@/utils/review/sentences'
import { useAtomValue } from 'jotai'
import { useCallback, useEffect, useState } from 'react'

/** A database that never answers must not keep the sentences away. In milliseconds. */
const MAX_WAIT = 3000
/** The place after the last group. */
const END = ''

export async function readHistory(): Promise<SentenceHistory> {
  const records = await Promise.race([
    readSentences(),
    new Promise<never[]>((resolve) => {
      window.setTimeout(() => resolve([]), MAX_WAIT)
    }),
  ])
  return toHistory(records)
}

export type PreparedSession = {
  session: Session
  /** One for each item. */
  sentences: Sentence[]
}

/**
 * Gets the sentences of the session. A review can have words of another dictionary, where the sentence can be a
 * different one, because the word means something else there.
 */
async function prepare(session: Session, book: SentenceBook): Promise<PreparedSession> {
  const others = new Set(getItems(session).map(({ dict }) => dict))
  others.delete(session.dictId)
  const books = new Map([[session.dictId, book.sentences]])
  await Promise.all(
    Array.from(others, async (dict) => {
      // Without a connection, or when the dictionary is gone, this one may have the word too.
      if (idDictionaryMap[dict]) books.set(dict, await loadSentences(dict).catch(() => new Map<string, Sentence>()))
    }),
  )
  const find = ({ word, dict }: { word: string; dict: string }) => books.get(dict)?.get(word) ?? book.sentences.get(word)

  const currentKey = getItems(session)[session.index]?.key
  // A new version of the library can have lost a sentence.
  const parts = session.parts.map((part) => ({ ...part, items: part.items.filter(find) })).filter(({ items }) => items.length > 0)
  const items = getItems({ parts })
  const index = Math.max(
    items.findIndex(({ key }) => key === currentKey),
    0,
  )
  return { session: { ...session, parts, index }, sentences: items.flatMap((item) => find(item) ?? []) }
}

function findGroup(book: SentenceBook, dictId: string, history: SentenceHistory, wordChapter: number | undefined): number {
  const { groups, sentences } = book
  const findByWord = (word: string | undefined) => (word ? groups.findIndex((words) => words.includes(word)) : -1)
  const place = readPlace(dictId)
  if (place === END) return groups.length
  const saved = findByWord(place)
  if (saved >= 0) return saved

  // On another device, or with an empty storage, the records still tell the place.
  const last = findByWord(history.lastWords.get(dictId))
  if (last >= 0) return groups[last].every((word) => history.finished.has(word)) ? last + 1 : last

  return Math.max(wordChapter === undefined ? 0 : findGroupOfChapter({ groups, sentences }, wordChapter), 0)
}

const findGroupOfChapter = ({ groups, sentences }: SentenceBook, chapter: number) =>
  groups.findIndex((words) => words.some((word) => (sentences.get(word)?.chapter ?? 0) >= chapter))

type SessionOptions = {
  dictId: string
  book: SentenceBook | undefined
  hint: SentenceHint
  /** The chapter that the user has just chosen. */
  chosenChapter: number | undefined
}

export function useSession({ dictId, book, hint, chosenChapter }: SessionOptions) {
  const wordPlace = useAtomValue(currentPlaceAtom)
  const wordChapter = wordPlace?.dictId === dictId ? wordPlace.chapter : undefined
  const [state, setState] = useState<{ dictId: string; group: number; history: SentenceHistory; prepared: PreparedSession }>()

  const open = useCallback(
    async (chosenGroup?: number) => {
      if (!book) return undefined
      const history = await readHistory()
      const group = chosenGroup ?? findGroup(book, dictId, history, wordChapter)
      const words = book.groups[group] ?? []
      const saved = readSession(dictId, hint)
      const session = saved && saved.group[0] === words[0] ? saved : createSession(dictId, words, hint, history)
      return { dictId, group, history, prepared: await prepare(session, book) }
    },
    [book, dictId, hint, wordChapter],
  )

  useEffect(() => {
    if (!book) return
    let isCurrent = true
    const chosenGroup = chosenChapter === undefined ? -1 : findGroupOfChapter(book, chosenChapter)
    if (chosenGroup >= 0) savePlace(dictId, book.groups[chosenGroup][0])
    open().then((next) => isCurrent && setState(next))
    return () => {
      isCurrent = false
    }
    // The place in the words only counts for the first visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book, dictId, hint, chosenChapter])

  /** Goes to a group, or to the end after the last one. */
  const goToGroup = async (group: number) => {
    savePlace(dictId, book?.groups[group]?.[0] ?? END)
    setState(await open(group))
  }

  /** Remembers the next group. Until then, a refresh comes back to this one. */
  const finish = (session: Session) => {
    if (session.isRetry || !state || !book) return
    endSession(session)
    // A session with only reviews has no group of its own.
    if (session.group.length > 0) savePlace(dictId, book.groups[state.group + 1]?.[0] ?? END)
  }

  const retry = async (session: Session, items: SessionPart['items']) => {
    if (!state || !book) return
    setState({ ...state, prepared: await prepare(createRetry(session, items), book) })
  }

  return { state: state?.dictId === dictId ? state : undefined, goToGroup, finish, retry }
}
