import { readGivenAnswers } from './answers'
import type { LearnedWord } from './learned'
import { listLearned } from './learned'
import type { AskedAs, Plan, PlanWord, StudiedWord } from './plan'
import { estimateDays, makePlan, pickReviews } from './plan'
import type { CardState, DayResult } from './schedule'
import { getPracticeResults, replay, uniteResults } from './schedule'
import { CHAPTER_LENGTH } from '@/constants'
import { loadPracticeWords } from '@/pages/ErrorBook/loadPracticeWords'
import { isTakenOut } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import type { MemorizeConfig } from '@/store/memorizeAtom'
import type { PracticeWord } from '@/store/wordBookAtom'
import { readStudyDicts } from '@/utils/db/articles'
import { readCards } from '@/utils/db/cards'
import { isCustomDictId } from '@/utils/db/custom-dict-db'
import { isKnownWord } from '@/utils/db/known-words'
import { toCurrentEntries, wordBookDB } from '@/utils/db/word-book'
import { EXAM_ANSWERS_DICT } from '@/utils/examAnswers'
import { getCurrentName } from '@/utils/renamedWords'
import { addMissingWords, readEnglishPractice, readMissingWords } from '@/utils/review'
import { countStreak, getScheduleKey, toDay } from '@/utils/review/schedule'
import { wordListFetcher } from '@/utils/wordListFetcher'

export const isEnglish = (dictId: string | undefined) =>
  dictId !== undefined && dictId !== EXAM_ANSWERS_DICT && idDictionaryMap[dictId]?.language === 'en'

const isKnown = (name: string) => isKnownWord({ name, trans: [], usphone: '', ukphone: '' }, 'en')

type Answers = {
  /** The first answer of each day. The second try after a mistake does not count. */
  results: DayResult[]
  dicts: string[]
  last: { day: number; isRecalled: boolean; askedAs: AskedAs }
}

/** The answers on the cards, for each word. */
async function readAnswers() {
  const answers = new Map<string, Answers>()
  const days = new Set<number>()
  readGivenAnswers(await readCards()).forEach(({ word: name, dict, day, isRecalled, askedAs }) => {
    days.add(day)
    const word = getCurrentName(dict, name)
    const old = answers.get(word)
    const last = { day, isRecalled, askedAs }
    if (!old) {
      answers.set(word, { results: [{ day, isRecalled }], dicts: [dict], last })
      return
    }
    if (day >= old.last.day) old.last = last
    old.dicts = [dict, ...old.dicts.filter((other) => other !== dict)]
    // In the wrong order only after a change of the clock or on two devices.
    if (old.results.some((result) => result.day === day)) return
    old.results.push({ day, isRecalled })
    old.results.sort((a, b) => a.day - b.day)
  })
  return { answers, days }
}

/** What came out for each word the last time. The page counts after every chapter, and most words have not changed since then. */
const states = new Map<string, { key: string; state?: CardState }>()

function getState(word: string, results: DayResult[]): CardState | undefined {
  const key = results.map(({ day, isRecalled, isSlow }) => `${isRecalled ? day : -day}${isSlow ? 's' : ''}`).join()
  let known = states.get(word)
  if (known?.key !== key) {
    known = { key, state: replay(results) }
    states.set(word, known)
  }
  return known.state
}

/** What the typing from memory of today has done for the plan. A word that was not due yet is no work of today. */
function readDictated(results: DayResult[], today: number): StudiedWord['dictated'] {
  if (results[results.length - 1]?.day !== today) return undefined
  const before = replay(results.slice(0, -1))
  if (!before) return 'new'
  return before.dueDay <= today ? 'review' : undefined
}

/** How long the words are worked on at once, in ms, so that the keys of a long-time user do not wait. */
const WORK_TIME = 12

/** Every English word that the user has typed or was asked. `names` also has the ones that are left out. */
async function readStudied(today: number) {
  const [practice, { answers, days }, studyDicts] = await Promise.all([
    readEnglishPractice(),
    readAnswers(),
    // The review also works without the articles.
    readStudyDicts().catch(() => new Set<string>()),
  ])
  const missing = readMissingWords()
  const names = new Set<string>()
  const studied: StudiedWord[] = []

  const add = (
    word: string,
    dicts: string[],
    rest: Pick<StudiedWord, 'firstDay' | 'lastPracticeDay' | 'mistakeCount'>,
    practiced: DayResult[],
    /** The first day that it was typed from memory, also when that was too soon to count. */
    memoryDay?: number,
  ) => {
    names.add(word)
    if (missing.has(getScheduleKey('en', word)) || isKnown(word)) return
    // A word that the user has taken out of a dictionary of their own may also be in another one.
    const [dict, ...otherDicts] = dicts.filter((dict) => dict !== EXAM_ANSWERS_DICT && !isTakenOut(dict, word))
    if (dict === undefined) return
    const answer = answers.get(word)
    const results = uniteResults(practiced, answer?.results ?? [])
    const last = answer?.last.day === today ? answer.last : undefined
    const isOfArticle = memoryDay !== undefined && [dict, ...otherDicts].some((dict) => studyDicts.has(dict))
    const wasAsked = results.some(({ day }) => day < today)
    studied.push({
      word,
      dict,
      otherDicts,
      ...rest,
      learnedDay: results[0]?.day,
      promisedDay: isOfArticle && !wasAsked ? memoryDay + 1 : undefined,
      state: getState(word, results),
      dictated: last ? undefined : readDictated(results, today),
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
      history.results[0]?.day,
    )
  }
  answers.forEach(({ dicts }, word) => {
    if (!names.has(word)) add(word, dicts, { mistakeCount: 0 }, [])
  })
  return { studied, names, days: new Set([...Array.from(practice.practiceDays), ...Array.from(days)]) }
}

/** Where the user is in the practice. New words begin there. */
export type PracticePlace = { dictId: string; chapter: number } | undefined

type Wanted = {
  has: (word: StudiedWord) => boolean
  /** All words in the order to learn them, also the ones that the user has met. */
  words: { word: string; dict: string }[]
}

/** The words that the user has chosen to learn. */
async function readWanted({ source, place, hasFresh }: Pick<PlanSettings, 'source' | 'place' | 'hasFresh'>): Promise<Wanted> {
  if (source === 'wordBook') {
    const entries = toCurrentEntries(await wordBookDB.words.orderBy('addedAt').reverse().toArray())
    // One that its dictionary no longer has would take the place of another word every day.
    const missing = readMissingWords()
    const isThere = ({ name, language, dict }: { name: string; language: string; dict: string }) =>
      language === 'en' && dict !== EXAM_ANSWERS_DICT && !missing.has(getScheduleKey('en', name))
    const words = entries.filter(isThere).map(({ name, dict }) => ({ word: name, dict }))
    const names = new Set(words.map(({ word }) => word))
    return { has: ({ word }) => names.has(word), words }
  }
  if (!place || !isEnglish(place.dictId)) return { has: () => false, words: [] }
  const { dictId, chapter } = place
  // Without new words, the records are enough, and nothing is loaded only to count.
  if (!hasFresh) return { has: ({ dict, otherDicts }) => dict === dictId || !!otherDicts?.includes(dictId), words: [] }
  const { url, sections } = idDictionaryMap[dictId]
  const list = await wordListFetcher(url)
  // On from the chapter of the user, and then the ones that were skipped before it.
  const start = isCustomDictId(dictId)
    ? Math.max(
        0,
        list.findIndex((word) => (word.chapter ?? 0) >= chapter),
      )
    : (sections?.[chapter]?.start ?? Math.max(0, chapter) * CHAPTER_LENGTH)
  const names = new Set([...list.slice(start), ...list.slice(0, start)].map(({ name }) => name))
  return { has: ({ word }) => names.has(word), words: Array.from(names, (word) => ({ word, dict: dictId })) }
}

export type PlanSettings = Pick<MemorizeConfig, 'newPerDay' | 'source'> & {
  place: PracticePlace
  /** Without it, only words from the practice come. */
  hasFresh: boolean
}

async function readPlan(
  { newPerDay, source, place, hasFresh }: PlanSettings,
  isMore = false,
  today = toDay(new Date()),
): Promise<Plan & { today: number }> {
  const [{ studied, names }, wanted] = await Promise.all([readStudied(today), readWanted({ source, place, hasFresh })])
  const isNew = ({ word }: { word: string }) => /[a-z]/i.test(word) && !names.has(word) && !isKnown(word)
  const fresh = hasFresh ? wanted.words.filter(isNew) : []
  const marked = studied.map((word) => ({ ...word, isWanted: !word.state && wanted.has(word) }))
  return { ...makePlan({ studied: marked, fresh, today, newPerDay, isMore }), today }
}

export type TodayCount = { total: number; freshCount: number }

/** How many words are left to review today, with the new ones that come along. With new words only, there is nothing to review. */
export async function countToday(settings: PlanSettings): Promise<TodayCount> {
  const { words } = await readPlan(settings)
  const freshCount = words.filter(({ kind }) => kind === 'fresh').length
  return freshCount === words.length ? { total: 0, freshCount: 0 } : { total: words.length, freshCount }
}

/** How many of these words come in the review of tomorrow, when nothing is done until then. */
export async function countTomorrow(settings: PlanSettings, names: ReadonlySet<string>): Promise<number> {
  const { words } = await readPlan({ ...settings, hasFresh: false }, false, toDay(new Date()) + 1)
  return words.filter(({ word }) => names.has(word)).length
}

/** How many English words are left to review, for a user of the cards who practices another language now. */
export const countBesideLanguage = async (settings: PlanSettings): Promise<number> =>
  (await readCards()).length > 0 ? (await countToday(settings)).total : 0

export type CardWord = PracticeWord & Pick<PlanWord, 'kind' | 'state' | 'again'>
export type Session = Omit<Plan, 'words'> & { words: CardWord[]; today: number; isMore: boolean }

/** How often the words are chosen again without the ones that their dictionary no longer has. */
const MAX_TRIES = 5

/** The chosen words, as their dictionaries have them. Throws when a dictionary can't be loaded. */
async function loadChosen<T extends { words: PlanWord[] }>(choose: () => Promise<T>): Promise<Omit<T, 'words'> & { words: CardWord[] }> {
  for (let i = 1; ; i++) {
    const plan = await choose()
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

/** The words to do now. Throws when a dictionary can't be loaded. */
export const loadSession = (settings: PlanSettings, { isMore = false } = {}): Promise<Session> =>
  loadChosen(async () => ({ ...(await readPlan(settings, isMore)), isMore }))

/** One more new word, in place of one that the user has known before. There is none when the day has enough, or no word is left. */
export async function loadNewWord(settings: PlanSettings, isMore: boolean, exclude: ReadonlySet<string>): Promise<CardWord | undefined> {
  const { words } = await loadChosen(async () => {
    const plan = await readPlan(settings, isMore)
    return { words: plan.words.filter(({ word, kind }) => kind !== 'review' && !exclude.has(word)).slice(0, 1) }
  })
  return words[0]
}

/**
 * Words to review after a chapter: the ones that are due first, and then the ones that were only copied so far. The limits of the
 * day do not count, because the user chooses how many chapters to type. Throws when a dictionary can't be loaded.
 */
export async function loadReviews(count: number, exclude: ReadonlySet<string>): Promise<CardWord[]> {
  const { words } = await loadChosen(async () => {
    const today = toDay(new Date())
    const { studied } = await readStudied(today)
    return { words: pickReviews(studied, today, count, exclude) }
  })
  return words
}

/** Every word that was asked, on the cards or from memory in a chapter, with the day that it comes back. */
export async function readLearned(): Promise<{ today: number; words: LearnedWord[] }> {
  const today = toDay(new Date())
  const { studied } = await readStudied(today)
  return { today, words: listLearned(studied, today) }
}

export type DaySummary = {
  /** Whether there is a word for the list of the learned ones. */
  hasLearned: boolean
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
  /** How far the user is in the dictionary, or in the word book. Missing when there are no new words to learn. */
  progress?: DictProgress
}

export type DictProgress = {
  /** Words that were asked, on the cards or from memory in a chapter. */
  learnedCount: number
  /** The others that the user has marked as known. */
  knownCount: number
  totalCount: number
  /** In how many days the rest is learned. */
  days: number
  /** Whether that is the speed of the last days, and not only what the settings say. */
  isMeasured: boolean
}

/** What the user has done today. */
export async function readSummary(settings: PlanSettings): Promise<DaySummary> {
  const today = toDay(new Date())
  const [{ studied, days }, { answers }, wanted] = await Promise.all([readStudied(today), readAnswers(), readWanted(settings)])
  const asked = studied.filter((word) => word.today)
  const isRecalled = ({ word }: StudiedWord) => answers.get(word)?.results.find(({ day }) => day === today)?.isRecalled === true

  const learned = new Set(studied.flatMap(({ word, state }) => (state ? [word] : [])))
  const total = wanted.words.filter(({ word }) => /[a-z]/i.test(word))
  const names = new Set(total.map(({ word }) => word))
  const learnedCount = total.filter(({ word }) => learned.has(word)).length
  const knownCount = total.filter(({ word }) => !learned.has(word) && isKnown(word)).length
  const hasProgress = settings.hasFresh && (settings.source === 'wordBook' || isEnglish(settings.place?.dictId))
  const progress = hasProgress
    ? {
        learnedCount,
        knownCount,
        totalCount: total.length,
        // Other dictionaries say nothing about the speed in this one.
        ...estimateDays(
          studied.filter(({ word }) => names.has(word)),
          total.length - learnedCount - knownCount,
          settings.newPerDay,
          today,
        ),
      }
    : undefined
  return {
    hasLearned: learned.size > 0,
    progress,
    todayCount: asked.length,
    recalledCount: asked.filter(isRecalled).length,
    newCount: asked.filter(({ today }) => today?.isFirstDay).length,
    forgotten: asked.filter((word) => !isRecalled(word)).map(({ word, dict }) => ({ word, dict })),
    tomorrowCount: studied.filter(({ state, promisedDay }) => (state?.dueDay ?? promisedDay) === today + 1).length,
    streak: countStreak(days, today),
    leftCount: makePlan({ studied, fresh: [], today, newPerDay: settings.newPerDay }).leftCount,
  }
}
