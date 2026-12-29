import type { AskedAs, Plan, PlanWord, StudiedWord } from './plan'
import { makePlan } from './plan'
import type { CardState, DayResult } from './schedule'
import { getPracticeResults, replay, uniteResults } from './schedule'
import { CHAPTER_LENGTH } from '@/constants'
import { loadPracticeWords } from '@/pages/ErrorBook/loadPracticeWords'
import { isTakenOut } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import type { MemorizeConfig } from '@/store/memorizeAtom'
import type { PracticeWord } from '@/store/wordBookAtom'
import { readCards } from '@/utils/db/cards'
import { isKnownWord } from '@/utils/db/known-words'
import { toCurrentEntries, wordBookDB } from '@/utils/db/word-book'
import { getCurrentName } from '@/utils/renamedWords'
import { addMissingWords, readEnglishPractice, readMissingWords } from '@/utils/review'
import { correctTime, countStreak, getScheduleKey, toDay } from '@/utils/review/schedule'
import { wordListFetcher } from '@/utils/wordListFetcher'

export const isEnglish = (dictId: string | undefined) => dictId !== undefined && idDictionaryMap[dictId]?.language === 'en'

const isKnown = (name: string) => isKnownWord({ name, trans: [], usphone: '', ukphone: '' }, 'en')

type Answers = {
  /** The first answer of each day. The second try after a mistake does not count. */
  results: DayResult[]
  dicts: string[]
  last: { day: number; isRecalled: boolean; askedAs: AskedAs }
}

/** The answers on the cards, for each word. */
async function readAnswers() {
  const records = await readCards()
  const undone = new Set(records.map(({ undoes }) => undoes))
  const answers = new Map<string, Answers>()
  const days = new Set<number>()
  let previousTime: number | undefined
  for (const { id, word: name, dict, timeStamp, isRecalled, askedAs, undoes } of records) {
    const time = correctTime(timeStamp, previousTime)
    if (time === undefined || undoes || undone.has(id)) continue
    previousTime = time
    const day = toDay(new Date(time * 1000))
    days.add(day)
    const word = getCurrentName(dict, name)
    const old = answers.get(word)
    const last = { day, isRecalled, askedAs }
    if (!old) {
      answers.set(word, { results: [{ day, isRecalled }], dicts: [dict], last })
      continue
    }
    old.last = last
    old.dicts = [dict, ...old.dicts.filter((other) => other !== dict)]
    // In the wrong order only after a change of the clock or on two devices.
    if (old.results.some((result) => result.day === day)) continue
    old.results.push({ day, isRecalled })
    old.results.sort((a, b) => a.day - b.day)
  }
  return { answers, days }
}

/** What came out for each word the last time. The page counts after every chapter, and most words have not changed since then. */
const states = new Map<string, { key: string; state?: CardState }>()

function getState(word: string, results: DayResult[]): CardState | undefined {
  const key = results.map(({ day, isRecalled }) => (isRecalled ? day : -day)).join()
  let known = states.get(word)
  if (known?.key !== key) {
    known = { key, state: replay(results) }
    states.set(word, known)
  }
  return known.state
}

/** How long the words are worked on at once, in ms, so that the keys of a long-time user do not wait. */
const WORK_TIME = 12

/** Every English word that the user has typed or was asked. `names` also has the ones that are left out. */
async function readStudied(today: number) {
  const [practice, { answers, days }] = await Promise.all([readEnglishPractice(), readAnswers()])
  const missing = readMissingWords()
  const names = new Set<string>()
  const studied: StudiedWord[] = []

  const add = (
    word: string,
    dicts: string[],
    rest: Pick<StudiedWord, 'firstDay' | 'lastPracticeDay' | 'mistakeCount'>,
    practiced: DayResult[],
  ) => {
    names.add(word)
    if (missing.has(getScheduleKey('en', word)) || isKnown(word)) return
    // A word that the user has taken out of a dictionary of their own may also be in another one.
    const [dict, ...otherDicts] = dicts.filter((dict) => !isTakenOut(dict, word))
    if (dict === undefined) return
    const answer = answers.get(word)
    const results = uniteResults(practiced, answer?.results ?? [])
    const last = answer?.last.day === today ? answer.last : undefined
    studied.push({
      word,
      dict,
      otherDicts,
      ...rest,
      state: getState(word, results),
      today: last && { isRecalled: last.isRecalled, askedAs: last.askedAs, isFirstDay: results[0].day >= today },
    })
  }

  let start = performance.now()
  for (const { history, schedule } of practice.words) {
    if (performance.now() - start > WORK_TIME) {
      await new Promise((resolve) => setTimeout(resolve))
      start = performance.now()
    }
    const { word, dict, otherDicts = [], mistakeCount } = schedule
    const dicts = [dict, ...otherDicts, ...(answers.get(word)?.dicts ?? [])]
    add(
      word,
      Array.from(new Set(dicts)),
      { firstDay: history.firstDay, lastPracticeDay: history.lastDay, mistakeCount },
      getPracticeResults(history, answers.get(word)?.results[0]?.day),
    )
  }
  answers.forEach(({ dicts }, word) => {
    if (!names.has(word)) add(word, dicts, { mistakeCount: 0 }, [])
  })
  return { studied, names, days: new Set([...Array.from(practice.practiceDays), ...Array.from(days)]) }
}

/** Where the user is in the practice. New words begin there. */
export type PracticePlace = { dictId: string; chapter: number } | undefined

async function readFresh(source: MemorizeConfig['source'], place: PracticePlace, names: ReadonlySet<string>) {
  const isNew = (name: string) => /[a-z]/i.test(name) && !names.has(name) && !isKnown(name)
  if (source === 'wordBook') {
    const entries = toCurrentEntries(await wordBookDB.words.orderBy('addedAt').reverse().toArray())
    return entries.filter(({ language, name }) => language === 'en' && isNew(name)).map(({ name, dict }) => ({ word: name, dict }))
  }
  if (!place || !isEnglish(place.dictId)) return []
  const { dictId, chapter } = place
  const words = await wordListFetcher(idDictionaryMap[dictId].url)
  // On from the chapter of the user, and then the ones that were skipped before it.
  const start = Math.max(0, chapter) * CHAPTER_LENGTH
  const sorted = Array.from(new Set([...words.slice(start), ...words.slice(0, start)].map(({ name }) => name)))
  return sorted.filter(isNew).map((word) => ({ word, dict: dictId }))
}

export type PlanSettings = Pick<MemorizeConfig, 'newPerDay' | 'source'> & {
  place: PracticePlace
  /** Without it, only words from the practice come. */
  hasFresh: boolean
}

async function readPlan({ newPerDay, source, place, hasFresh }: PlanSettings, isMore = false): Promise<Plan & { today: number }> {
  const today = toDay(new Date())
  const { studied, names } = await readStudied(today)
  const fresh = hasFresh ? await readFresh(source, place, names) : []
  return { ...makePlan({ studied, fresh, today, newPerDay, isMore }), today }
}

/** How many words are left for today. */
export const countToday = async (settings: PlanSettings): Promise<number> => (await readPlan(settings)).words.length

export type CardWord = PracticeWord & Pick<PlanWord, 'kind' | 'state' | 'again'>
export type Session = Omit<Plan, 'words'> & { words: CardWord[]; today: number }

/** How often the plan is made again without the words that their dictionary no longer has. */
const MAX_TRIES = 5

/** The words to do now, as their dictionaries have them. Throws when a dictionary can't be loaded. */
export async function loadSession(settings: PlanSettings, { isMore = false } = {}): Promise<Session> {
  for (let i = 1; ; i++) {
    const plan = await readPlan(settings, isMore)
    const loaded = new Map((await loadPracticeWords(plan.words)).map((word) => [word.name, word]))
    const gone = plan.words.filter(({ word }) => !loaded.has(word)).map(({ word }) => word)
    if (gone.length > 0) addMissingWords('en', gone)
    if (gone.length > 0 && i < MAX_TRIES) continue
    const words = plan.words.flatMap(({ word: name, kind, state, again }): CardWord[] => {
      const word = loaded.get(name)
      return word ? [{ ...word, kind, state, again }] : []
    })
    return { ...plan, words }
  }
}

export type DaySummary = {
  /** Words that were asked today, and how many of them were remembered at the first try. */
  todayCount: number
  recalledCount: number
  newCount: number
  forgotten: { word: string; dict: string }[]
  /** How many words are due tomorrow. */
  tomorrowCount: number
  streak: number
  /** Words that are still due after the ones of today. */
  leftCount: number
}

/** What the user has done today. */
export async function readSummary(settings: PlanSettings): Promise<DaySummary> {
  const today = toDay(new Date())
  const [{ studied, days }, { answers }] = await Promise.all([readStudied(today), readAnswers()])
  const asked = studied.filter((word) => word.today)
  const isRecalled = ({ word }: StudiedWord) => answers.get(word)?.results.find(({ day }) => day === today)?.isRecalled === true
  return {
    todayCount: asked.length,
    recalledCount: asked.filter(isRecalled).length,
    newCount: asked.filter(({ today }) => today?.isFirstDay).length,
    forgotten: asked.filter((word) => !isRecalled(word)).map(({ word, dict }) => ({ word, dict })),
    tomorrowCount: studied.filter(({ state }) => state?.dueDay === today + 1).length,
    streak: countStreak(days, today),
    leftCount: makePlan({ studied, fresh: [], today, newPerDay: settings.newPerDay }).leftCount,
  }
}
