import { createRetry, createSession, endSession, getItems, isMostlyTyped, readPlace, readSession, savePlace } from './session'
import type { Session, SessionPart } from './session'
import type { Sentence, SentenceBook } from './useSentences'
import { loadSentences } from './useSentences'
import { idDictionaryMap } from '@/resources/dictionary'
import { savedPlaceAtom } from '@/store/dictPlaceAtom'
import { typedPlaceAtom } from '@/store/leaveFinishedAtom'
import type { SentenceHint } from '@/store/sentenceAtom'
import { readSentences } from '@/utils/db/sentences'
import { recordFinishedText } from '@/utils/mixpanel'
import type { SentenceHistory } from '@/utils/review/sentences'
import { toHistory } from '@/utils/review/sentences'
import { isSentenceList } from '@/utils/sentenceList'
import { useAtomValue } from 'jotai'
import { useCallback, useEffect, useRef, useState } from 'react'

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

function endAndReport(session: Session) {
  if (endSession(session) && isMostlyTyped(session)) recordFinishedText('sentences')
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
  if (place === END) return findNextGroup(book, groups.length, history.seen)
  const saved = findByWord(place)
  if (saved >= 0) return saved

  // On another device, or with an empty storage, the records still tell the place.
  const last = findByWord(history.lastWords.get(dictId))
  if (last >= 0) return groups[last].every((word) => history.finished.has(word)) ? findNextGroup(book, last, history.seen) : last

  return Math.max(wordChapter === undefined ? 0 : findGroupOfChapter({ groups, sentences }, wordChapter), 0)
}

/**
 * The group after this one. After the last one, the first with a sentence that was never typed or skipped, because the
 * user can have started in the middle. Without one, the number of groups.
 */
export function findNextGroup({ groups }: SentenceBook, group: number, seen: ReadonlySet<string>): number {
  if (group + 1 < groups.length) return group + 1
  const unseen = groups.findIndex((words, index) => index !== group && words.some((word) => !seen.has(word)))
  return unseen >= 0 ? unseen : groups.length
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
  const wordPlace = useAtomValue(typedPlaceAtom)
  const savedPlace = useAtomValue(savedPlaceAtom)
  // A list of sentences was once typed word by word. Without sentences typed yet, they go on from that place.
  const listChapter = isSentenceList(dictId) ? savedPlace(dictId)?.chapter : undefined
  const wordChapter = wordPlace?.dictId === dictId ? wordPlace.chapter : listChapter
  const [state, setState] = useState<{ dictId: string; group: number; history: SentenceHistory; prepared: PreparedSession }>()

  const open = useCallback(
    async (chosenGroup?: number) => {
      if (!book) return undefined
      const history = await readHistory()
      let saved = readSession(dictId, hint)
      // The page was closed before the space after a sentence. That one is done.
      if (saved?.isLineTyped) {
        if (saved.index + 1 < getItems(saved).length) saved = { ...saved, index: saved.index + 1, isLineTyped: false }
        else {
          endAndReport(saved)
          const group = book.groups.findIndex(([word]) => word === saved?.group[0])
          if (group >= 0) savePlace(dictId, book.groups[findNextGroup(book, group, history.seen)]?.[0] ?? END)
          saved = undefined
        }
      }
      const group = chosenGroup ?? findGroup(book, dictId, history, wordChapter)
      const words = book.groups[group] ?? []
      const session = saved && saved.group[0] === words[0] ? saved : createSession(dictId, words, hint, history)
      return { dictId, group, history, prepared: await prepare(session, book) }
    },
    [book, dictId, hint, wordChapter],
  )

  // Another way to type the sentences must not lead back to the chapter.
  const isChapterUsedRef = useRef(false)
  useEffect(() => {
    if (!book) return
    let isCurrent = true
    const chosenGroup = chosenChapter === undefined || isChapterUsedRef.current ? -1 : findGroupOfChapter(book, chosenChapter)
    isChapterUsedRef.current = true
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

  /** The group after the one on show, or the number of groups after all of them. */
  const nextGroup =
    state && book && (state.prepared.session.group.length > 0 ? findNextGroup(book, state.group, state.history.seen) : state.group)

  /** Remembers the next group. Until then, a refresh comes back to this one. */
  const finish = (session: Session) => {
    if (session.isRetry || !state || !book) return
    endAndReport(session)
    // A session with only reviews has no group of its own.
    if (session.group.length > 0 && nextGroup !== undefined) savePlace(dictId, book.groups[nextGroup]?.[0] ?? END)
  }

  const retry = async (session: Session, items: SessionPart['items']) => {
    if (!state || !book) return
    setState({ ...state, prepared: await prepare(createRetry(session, items), book) })
  }

  return { state: state?.dictId === dictId ? state : undefined, nextGroup, goToGroup, finish, retry }
}
