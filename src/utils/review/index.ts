import type { WordSchedule } from './schedule'
import { addRecord, correctTime, countStreak, getScheduleKey, getStep, sortDueWords, toDay } from './schedule'
import { createSlowRecallReader } from './slowRecall'
import { loadPracticeWords } from '@/pages/ErrorBook/loadPracticeWords'
import { isTakenOut } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import type { PracticeWord } from '@/store/wordBookAtom'
import type { LanguageType } from '@/typings'
import { db } from '@/utils/db'
import { readCards } from '@/utils/db/cards'
import { isKnownWord } from '@/utils/db/known-words'
import type { IWordRecord } from '@/utils/db/record'
import { readGivenAnswers } from '@/utils/memorize/answers'
import { readForgottenDays } from '@/utils/memorize/forgottenDays'
import type { WordHistory } from '@/utils/memorize/schedule'
import { addPractice } from '@/utils/memorize/schedule'
import { getAllNames, getCurrentName } from '@/utils/renamedWords'
import { safeStorage } from '@/utils/safeStorage'

/** How many words one review has. */
export const DAILY_REVIEW_LENGTH = 20
/** How many records are read at once. Reading all of them would stop the page for long-time users. */
const CHUNK_LENGTH = 2000
const STORAGE_KEY = 'dailyReview'

/**
 * The schedule is worked out from the practice records and is not saved, so that it cannot disagree with them,
 * and an older version, a backup or an import needs nothing new.
 */
type Schedule = {
  words: Map<string, WordSchedule>
  /** What the practice says about the English words, for the cards. */
  histories: Map<string, WordHistory>
  /** Whether each English word had a mistake, or a look at the answer, on each day of its practice. */
  failures: Map<string, Map<number, boolean>>
  practiceDays: Set<number>
  readSlowRecall: ReturnType<typeof createSlowRecallReader>
  lastId: number
  lastTime?: number
  recordCount: number
}

type SavedRecord = IWordRecord & { id: number }

const createSchedule = (): Schedule => ({
  words: new Map(),
  histories: new Map(),
  failures: new Map(),
  practiceDays: new Set(),
  readSlowRecall: createSlowRecallReader(),
  lastId: 0,
  recordCount: 0,
})

let schedule = createSchedule()
let pendingRead: Promise<unknown> = Promise.resolve()

async function readNewRecords() {
  // Deleted records, or older ones from a backup, also in another tab. The schedule cannot be turned back, so it starts over.
  if ((await db.wordRecords.where(':id').belowOrEqual(schedule.lastId).count()) !== schedule.recordCount) schedule = createSchedule()

  for (;;) {
    const records = (await db.wordRecords.where(':id').above(schedule.lastId).limit(CHUNK_LENGTH).toArray()) as SavedRecord[]
    records.forEach((record) => {
      schedule.recordCount += 1
      schedule.lastId = record.id
      const timeStamp = correctTime(record.timeStamp, schedule.lastTime)
      if (timeStamp === undefined) return
      schedule.lastTime = timeStamp
      schedule.practiceDays.add(toDay(new Date(timeStamp * 1000)))
      const language = idDictionaryMap[record.dict]?.language
      if (!language) return
      const word = getCurrentName(record.dict, record.word)
      const key = getScheduleKey(language, word)
      const isSlow = schedule.readSlowRecall(record)
      // English words come back by the cards, see below.
      const isSlowStep = isSlow && language !== 'en'
      schedule.words.set(key, addRecord(schedule.words.get(key), { ...record, word, timeStamp }, language, undefined, isSlowStep))
      if (language !== 'en') return
      const day = toDay(new Date(timeStamp * 1000))
      schedule.histories.set(word, addPractice(schedule.histories.get(word), record, day, isSlow))
      const failures = schedule.failures.get(word) ?? new Map<number, boolean>()
      schedule.failures.set(word, failures.set(day, failures.get(day) === true || record.wrongCount > 0 || !!record.isPeeked))
    })
    if (records.length < CHUNK_LENGTH) return
  }
}

/** The schedule with all records so far. */
async function getSchedule(): Promise<Schedule> {
  // One after the other, or two readers would count a record twice.
  const read = pendingRead.catch(() => undefined).then(readNewRecords)
  pendingRead = read
  await read
  return schedule
}

/** Call after records are merged or taken away. */
export function resetSchedule() {
  schedule = createSchedule()
}

/** What the practice says about each English word, and the days of all practice. */
export async function readEnglishPractice() {
  const { words, histories, practiceDays } = await getSchedule()
  return {
    practiceDays,
    words: Array.from(histories, ([word, history]) => ({ history, schedule: words.get(getScheduleKey('en', word)) as WordSchedule })),
  }
}

/** Every word that the user has practiced in any dictionary of the language, as the dictionary spells it now. */
export async function readPracticedWords(language: LanguageType): Promise<Set<string>> {
  const { words } = await getSchedule()
  return new Set(Array.from(words.values()).flatMap((item) => (item.language === language ? [item.word] : [])))
}

/** Reviews in a row without a mistake, each on a later day, after which a word no longer stands before the other mistakes. */
const REMEMBERED_STEP = 2

/** The words, see `getScheduleKey`, that were right again on several days since the last mistake. */
export async function readRememberedWords(): Promise<Set<string>> {
  const [{ words, failures }, cards] = await Promise.all([getSchedule(), readCards().catch(() => [])])
  // A forgotten card is a mistake too, and a remembered one is practice, though only the typing is in the records above.
  const steps = new Map(Array.from(words, ([key, { step }]) => [key, step]))
  readForgottenDays(readGivenAnswers(cards)).forEach((days, word) => {
    const typed = failures.get(word)
    // Only a word with a mistake in its typing has a place among the mistakes.
    if (!typed) return
    // As in the statistics, the card counts more than the typing on the same day.
    const all = new Map([...Array.from(typed), ...Array.from(days)])
    const inOrder = Array.from(all, ([day, hasFailed]) => ({ day, hasFailed })).sort((a, b) => a.day - b.day)
    steps.set(getScheduleKey('en', word), getStep(inOrder))
  })
  return new Set(Array.from(steps).flatMap(([key, step]) => (step >= REMEMBERED_STEP ? [key] : [])))
}

type SavedReview = {
  day: number
  /** The words of the last review of today, for each language. */
  words: Partial<Record<LanguageType, string[]>>
  /** Words that their dictionary no longer has, so that they are not offered every day. */
  missing: string[]
}

function readSavedReview(today: number): SavedReview {
  try {
    const saved: Partial<SavedReview> = JSON.parse(safeStorage.getItem(STORAGE_KEY) ?? '{}') ?? {}
    return { day: today, words: saved.day === today ? (saved.words ?? {}) : {}, missing: saved.missing ?? [] }
  } catch {
    return { day: today, words: {}, missing: [] }
  }
}

function saveReview(review: SavedReview) {
  safeStorage.setItem(STORAGE_KEY, JSON.stringify(review))
}

/** Words that their dictionary no longer has. */
export const readMissingWords = (): ReadonlySet<string> => new Set(readSavedReview(toDay(new Date())).missing)

export function addMissingWords(language: LanguageType, words: string[]) {
  const saved = readSavedReview(toDay(new Date()))
  const missing = [...saved.missing, ...words.map((word) => getScheduleKey(language, word))]
  saveReview({ ...saved, missing: Array.from(new Set(missing)) })
}

async function getDueWords(language: LanguageType) {
  const { words } = await getSchedule()
  const today = toDay(new Date())
  const saved = readSavedReview(today)
  const missing = new Set(saved.missing)
  const isDue = ({ word, dueDay, ...item }: WordSchedule) =>
    item.language === language &&
    dueDay <= today &&
    !missing.has(getScheduleKey(language, word)) &&
    !isKnownWord({ name: word, trans: [], usphone: '', ukphone: '' }, language)

  // A word that the user has taken out of a dictionary of their own may also be in another one that they practice.
  const inUse = (item: WordSchedule) => {
    const dict = [item.dict, ...(item.otherDicts ?? [])].find((dict) => !isTakenOut(dict, item.word))
    return dict === undefined ? [] : [dict === item.dict ? item : { ...item, dict }]
  }
  const due = sortDueWords(Array.from(words.values()).filter(isDue).flatMap(inUse))
  const started = saved.words[language]
  const startedWords = started && new Set(started)
  // The review may have been started before the spelling of a word was corrected.
  const isStarted = ({ word, dict }: WordSchedule) =>
    getAllNames(word).some((name) => startedWords?.has(name) && getCurrentName(dict, name) === word)
  return { saved, due, rest: startedWords && due.filter(isStarted) }
}

/** All words that are due, for the ones that come after a chapter. */
export const readDueWords = async (language: LanguageType): Promise<Pick<WordSchedule, 'word' | 'dict'>[]> =>
  (await getDueWords(language)).due

/** How many words are left for today. Once the review is done, no more words are offered until tomorrow. */
export async function countTodaysReview(language: LanguageType): Promise<number> {
  return (await readTodaysReview(language)).count
}

export type TodaysReview = {
  /** How many words are left of the review of today. */
  count: number
  /** Whether the user has done one today. */
  isDone: boolean
  /** Whether there are words for another one after it. */
  hasMore: boolean
}

export async function readTodaysReview(language: LanguageType): Promise<TodaysReview> {
  const { saved, due, rest } = await getDueWords(language)
  return {
    count: Math.min((rest ?? due).length, DAILY_REVIEW_LENGTH),
    isDone: rest?.length === 0 && !!saved.words[language]?.length,
    hasMore: due.length > 0,
  }
}

/** For how many days a language that the user has left is still offered. */
const OFFER_DAYS = 30

/** The language with words to review that was practiced last, for those who learn it beside English. */
export async function readOtherReview(): Promise<{ language: LanguageType; count: number } | undefined> {
  const { words } = await getSchedule()
  const today = toDay(new Date())
  const lastDays = new Map<LanguageType, number>()
  words.forEach(({ language, lastDay }) => {
    if (language !== 'en' && lastDay > today - OFFER_DAYS) lastDays.set(language, Math.max(lastDays.get(language) ?? 0, lastDay))
  })
  for (const [language] of Array.from(lastDays).sort((a, b) => b[1] - a[1])) {
    const { count } = await readTodaysReview(language)
    if (count > 0) return { language, count }
  }
  return undefined
}

/**
 * The words of the review: the rest of the one from today, or else a new one. With `isMore`, always a new one.
 * Throws when a dictionary can't be loaded.
 */
export async function startTodaysReview(language: LanguageType, { isMore = false } = {}): Promise<PracticeWord[]> {
  const { saved, due, rest } = await getDueWords(language)
  const candidates = !isMore && rest?.length ? rest : due
  const missing: string[] = []
  const words: PracticeWord[] = []

  for (let i = 0; i < candidates.length && words.length < DAILY_REVIEW_LENGTH; i += DAILY_REVIEW_LENGTH) {
    const group = candidates.slice(i, i + DAILY_REVIEW_LENGTH)
    const loaded = await loadPracticeWords(group)
    const names = new Set(loaded.map(({ name }) => name))
    missing.push(...group.filter(({ word }) => !names.has(word)).map(({ word }) => getScheduleKey(language, word)))
    // A homophone in romaji is only told apart by its notation, which the records do not have.
    words.push(...loaded.filter((word) => !isKnownWord(word, language)))
  }

  const review = words.slice(0, DAILY_REVIEW_LENGTH)
  saveReview({
    ...saved,
    words: { ...saved.words, [language]: review.map(({ name }) => name) },
    missing: [...saved.missing, ...missing],
  })
  return review
}

export type ReviewResult = {
  /** How many of the words come back tomorrow, because of a mistake or a look at the answer. */
  failedCount: number
  /** The other words that come back, and in how many days. */
  later?: { count: number; minDays: number; maxDays: number }
  learnedCount: number
  /** The words that were skipped, and are still due. */
  leftCount: number
  /** How many words a further review has. */
  moreCount: number
  /** Different words practiced today, in all dictionaries. */
  todayCount: number
  streak: number
}

/** What a finished review has changed. */
export async function getReviewResult(names: string[], language: LanguageType): Promise<ReviewResult> {
  const { due } = await getDueWords(language)
  const { words, practiceDays } = await getSchedule()
  const today = toDay(new Date())

  const reviewed = Array.from(new Set(names), (name) => words.get(getScheduleKey(language, name))).filter(
    (item): item is WordSchedule => item?.lastDay === today,
  )
  const days = reviewed.filter(({ hasFailed, dueDay }) => !hasFailed && dueDay !== Infinity).map(({ dueDay }) => dueDay - today)
  return {
    failedCount: reviewed.filter(({ hasFailed }) => hasFailed).length,
    later: days.length > 0 ? { count: days.length, minDays: Math.min(...days), maxDays: Math.max(...days) } : undefined,
    learnedCount: reviewed.filter(({ dueDay }) => dueDay === Infinity).length,
    leftCount: names.length - reviewed.length,
    moreCount: Math.min(due.length, DAILY_REVIEW_LENGTH),
    todayCount: Array.from(words.values()).filter(({ lastDay }) => lastDay === today).length,
    streak: countStreak(practiceDays, today),
  }
}
