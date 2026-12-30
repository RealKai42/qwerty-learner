import { Histogram } from './Histogram'
import type { TextStats } from './collectTexts'
import { collectTexts } from './collectTexts'
import { MIN_WEEK_WORDS } from './summarize'
import { idDictionaryMap } from '@/resources/dictionary'
import type { LanguageType } from '@/typings'
import { db } from '@/utils/db'
import { readAllCards } from '@/utils/db/cards'
import { isCustomDictId } from '@/utils/db/custom-dict-db'
import type { IChapterRecord, IWordRecord, LetterMistakes } from '@/utils/db/record'
import type { WordKeys } from '@/utils/db/sentences'
import type { GivenAnswer } from '@/utils/memorize/answers'
import { readGivenAnswers } from '@/utils/memorize/answers'
import { readForgottenDays } from '@/utils/memorize/forgottenDays'
import { getCurrentName } from '@/utils/renamedWords'
import type { WordSchedule } from '@/utils/review/schedule'
import { addRecord, correctTime, getScheduleKey, toDay } from '@/utils/review/schedule'

/** How many records are read at once. Reading all of them would stop the page for long-time users. */
const CHUNK_LENGTH = 5000
/** Longer than this between two letters is a break, in milliseconds. Older records can have hours of it. */
const MAX_LETTER_TIME = 2000
/** A chapter with more time than this for each word was left open, in seconds. */
const MAX_WORD_TIME = 30

/** How well a word is remembered: 0 is new, 1 was right on a later day, 2 was right after a week or more. */
export type Stage = 0 | 1 | 2

export function getStage({ step }: Pick<WordSchedule, 'step'>): Stage {
  if (step === 0) return 0
  // The fourth step is reached after an interval of 7 days.
  return step < 4 ? 1 : 2
}

export type DayStats = {
  words: Set<string>
  /** The words of the example sentences that were typed. */
  sentences: Set<string>
  /** How many sentences of each article were typed. */
  articles: Map<string, number>
  /** The letters of the words, and the right keys of the sentences. */
  letters: number
  /** How many times the user has answered a card. */
  answers: number
  /** How many words were practiced for the first time. */
  newWordCount: number
  /** Of the finished chapters and of all sentences. */
  seconds: number
  /** The chapters of each dictionary. A review has the chapter -1. */
  chapters: Map<string, Set<number>>
  /** By language and word: some words in romaji are spelled like English ones. */
  mistakes: Map<string, DayMistake>
}

export type DayMistake = {
  word: string
  count: number
  /** The dictionary of the word. The words of a sentence have none. */
  dict?: string
}

export function addDayMistake({ mistakes }: DayStats, language: LanguageType, { word, count, dict }: DayMistake) {
  const key = getScheduleKey(language, word)
  const old = mistakes.get(key)
  mistakes.set(key, { word, count: (old?.count ?? 0) + count, dict: dict ?? old?.dict })
}

export type WeekStats = { words: number; seconds: number; correct: number; wrong: number }

export type LetterStats = { typed: number; missed: number; times: Histogram }

/** The days between two practices of a word, up to and including the number. */
export const GAP_LIMITS = [1, 3, 7, 15, 30, Infinity]

export type Stats = {
  /** In the order in which they were practiced first. */
  words: WordSchedule[]
  days: Map<number, DayStats>
  /** How many letters were typed. The first number is the day of the week, from Monday. */
  hours: number[][]
  /** The key is the Monday. Thumbs on glass and fingers on a keyboard are not as fast, so only one of the two is in here. */
  weeks: Map<number, WeekStats>
  /** Where the words of the weeks were typed, when the user types in both places. */
  weeksFrom?: 'computer' | 'phone'
  /** How many words were in each stage at the end of a week with practice. */
  growth: { day: number; stages: [number, number, number] }[]
  /** For each of GAP_LIMITS: how often a word was practiced again, and how often it was right. */
  recall: { total: number; right: number }[]
  /** The share of words that were right at once, for each finished chapter of each dictionary. */
  chapters: Map<string, Map<number, number>>
  letters: Map<string, LetterStats>
  /** The time from the first letter to the second one. */
  pairs: Map<string, Histogram>
  /** The key is the right letter and the typed one. */
  mixUps: Map<string, number>
  /** The time before each letter but the first. `isPrivate` is a word that was only typed in what the user has brought. */
  rhythms: Map<string, { sums: number[]; count: number; isPrivate: boolean }>
  /** The letters of the finished words. The records do not tell which ones were typed again after a mistake. */
  letterCount: number
  /** Whether some words were typed from memory. The keys and fingers leave them out. */
  hasDictation: boolean
  /** Whether some words were typed on a phone. The keys and fingers leave them out too. */
  hasPhone: boolean
  /** The time of the finished chapters. */
  seconds: number
  /** The sentences of the dictionaries and of the articles. */
  texts: TextStats
}

const createStats = (): Stats => ({
  words: [],
  days: new Map(),
  hours: Array.from({ length: 7 }, () => Array(24).fill(0)),
  weeks: new Map(),
  growth: [],
  recall: GAP_LIMITS.map(() => ({ total: 0, right: 0 })),
  chapters: new Map(),
  letters: new Map(),
  pairs: new Map(),
  mixUps: new Map(),
  rhythms: new Map(),
  letterCount: 0,
  hasDictation: false,
  hasPhone: false,
  seconds: 0,
  texts: undefined as unknown as TextStats,
})

function getOrCreate<K, V>(map: Map<K, V>, key: K, create: () => V): V {
  let value = map.get(key)
  if (value === undefined) {
    value = create()
    map.set(key, value)
  }
  return value
}

const increase = <K>(map: Map<K, number>, key: K, by = 1) => map.set(key, (map.get(key) ?? 0) + by)

/** Day 0 was a Thursday. */
export const getWeekday = (day: number) => (day + 3) % 7
export const getMonday = (day: number) => day - getWeekday(day)

const createDay = (): DayStats => ({
  words: new Set(),
  sentences: new Set(),
  articles: new Map(),
  letters: 0,
  answers: 0,
  newWordCount: 0,
  seconds: 0,
  chapters: new Map(),
  mistakes: new Map(),
})

const getDay = (stats: Stats, day: number) => getOrCreate(stats.days, day, createDay)

const isLetter = (letter: string | undefined): letter is string =>
  letter !== undefined && letter >= 'a' && letter <= 'z' && letter.length === 1

/** Dictionaries and texts of the user can hold names and more that are nobody else's business. Neither may be shared. */
const isPrivateDict = (dict: string) => isCustomDictId(dict) || !idDictionaryMap[dict]

type TypedKeys = Pick<IWordRecord, 'word' | 'timing' | 'mistakes' | 'dictation'>

function addKeys(stats: Stats, { word, timing, mistakes, dictation }: TypedKeys, isPrivate: boolean) {
  const letters = word.toLowerCase()
  // A skipped word has fewer times than letters. Romaji can be typed in another spelling than the recorded one.
  const isComplete = timing.length === letters.length - 1

  // In a dictation, a wrong letter can be a gap in the memory, and a slow one the time to remember. Neither is about the fingers.
  for (let i = 0; i < letters.length && !dictation; i++) {
    const letter = letters[i]
    if (!isLetter(letter)) continue

    // With "continue" after a mistake, one missed letter makes all later ones wrong. Only the first one says something.
    const wrongKeys = mistakes[i - 1]?.length ? [] : (mistakes[i] ?? [])
    // The right letter without Shift is not a mix-up of two keys.
    const mixedUp = wrongKeys.map((key) => key.toLowerCase()).filter((key) => key !== letter)
    if (!isComplete && mixedUp.length === 0) continue

    const letterStats = getOrCreate(stats.letters, letter, () => ({ typed: 0, missed: 0, times: new Histogram(MAX_LETTER_TIME) }))
    letterStats.missed += mixedUp.length
    mixedUp.forEach((key) => isLetter(key) && increase(stats.mixUps, letter + key))
    if (!isComplete) continue

    letterStats.typed += 1
    if (i === 0) continue
    letterStats.times.add(timing[i - 1])
    if (isLetter(letters[i - 1])) getOrCreate(stats.pairs, letters[i - 1] + letter, () => new Histogram(MAX_LETTER_TIME)).add(timing[i - 1])
  }

  if (isComplete && /^[a-z]{7,}$/.test(letters)) {
    const rhythm = getOrCreate(stats.rhythms, word, () => ({ sums: Array(timing.length).fill(0), count: 0, isPrivate: true }))
    rhythm.count += 1
    if (!isPrivate) rhythm.isPrivate = false
    timing.forEach((time, i) => (rhythm.sums[i] += Math.min(time, MAX_LETTER_TIME)))
  }
}

/**
 * The words of a sentence that the user could see, typed as the words of a dictionary are. A hidden word is left out:
 * a mistake there is a gap in the memory, and a pause is time to think.
 */
function addTextKeys(stats: Stats, keys: WordKeys[], isPrivate: boolean) {
  keys.forEach(({ word, timing, mistakes, isHidden }) => {
    const characters = Array.from(word)
    if (isHidden || !Array.isArray(timing) || timing.length !== characters.length - 1) return
    // "(well," is the word "well". The keys around it have no finger in these statistics.
    const letters = characters.map((character) => isLetter(character.toLowerCase()))
    const start = letters.indexOf(true)
    const end = letters.lastIndexOf(true) + 1
    const core = characters.slice(start, end).join('')
    // The places must be the same for a string as for its characters, which an emoji in the middle would break.
    if (start < 0 || core.length !== end - start || core.toLowerCase().length !== core.length) return
    const ofLetters: LetterMistakes = {}
    Object.entries(mistakes ?? {}).forEach(([index, wrongKeys]) => {
      if (+index >= start && +index < end) ofLetters[+index - start] = wrongKeys
    })
    addKeys(stats, { word: core, timing: timing.slice(start, end - 1), mistakes: ofLetters }, isPrivate)
  })
}

/** One broken record must not hide all others. The app has always saved every field, but an import can bring anything. */
function repairWordRecord(record: Partial<IWordRecord>): IWordRecord | undefined {
  const { word, dict, timeStamp, timing, mistakes, wrongCount } = record
  if (typeof word !== 'string' || word === '' || !Number.isFinite(timeStamp)) return undefined
  return {
    ...record,
    word,
    dict: dict ?? '',
    chapter: record.chapter ?? null,
    timeStamp: timeStamp as number,
    timing: Array.isArray(timing) ? timing : [],
    mistakes: mistakes ?? {},
    wrongCount: wrongCount || 0,
  }
}

/** Follows the words through the records, which must come oldest first. */
class WordCollector {
  private words = new Map<string, WordSchedule>()
  private stages: [number, number, number] = [0, 0, 0]
  private week?: number

  /** `forgottenDays` has the days on which each English word was on a card, see `readForgottenDays`. */
  constructor(
    private stats: Stats,
    private forgottenDays: ReadonlyMap<string, ReadonlyMap<number, boolean>>,
  ) {}

  /**
   * An answer on a card. It says how well the user knows the word, and that they were here, but nothing about their typing.
   * A forgotten word is typed while it is in view right after it, and that does not make the day a good one.
   */
  addAnswer({ word: name, dict, timeStamp, day, isRecalled }: GivenAnswer) {
    const word = getCurrentName(dict, name)
    const dayStats = getDay(this.stats, day)
    dayStats.words.add(word)
    dayStats.answers += 1
    getOrCreate(dayStats.chapters, dict, () => new Set()).add(-1)
    this.moveTo(day)
    this.follow({ word, dict, timeStamp, wrongCount: 0, isPeeked: !isRecalled }, dayStats, day)
  }

  add(record: IWordRecord) {
    const { stats } = this
    const { dict, chapter, timeStamp, wrongCount, isPeeked } = record
    const word = getCurrentName(dict, record.word)
    const time = new Date(timeStamp * 1000)
    const day = toDay(time)

    const dayStats = getDay(stats, day)
    dayStats.words.add(word)
    getOrCreate(dayStats.chapters, dict, () => new Set()).add(chapter ?? -1)
    if (wrongCount > 0) addDayMistake(dayStats, idDictionaryMap[dict]?.language ?? 'en', { word, count: wrongCount, dict })
    dayStats.letters += word.length
    stats.hours[getWeekday(day)][time.getHours()] += word.length
    // The times and mistakes belong to the letters that were typed, so to the spelling in the record.
    // Two thumbs on glass say nothing about ten fingers on a keyboard.
    if (record.isPhone) stats.hasPhone = true
    else addKeys(stats, record, isPrivateDict(dict))
    if (record.dictation) stats.hasDictation = true
    // A skipped word has fewer times than letters.
    const letterCount = record.word.toLowerCase().length
    stats.letterCount += record.timing.length === letterCount - 1 ? letterCount : record.timing.length

    this.moveTo(day)
    const old = this.follow({ ...record, word }, dayStats, day)
    if (old && day > old.lastDay) {
      const recall = stats.recall[GAP_LIMITS.findIndex((limit) => day - old.lastDay <= limit)]
      recall.total += 1
      if (wrongCount === 0 && !isPeeked) recall.right += 1
    }
  }

  private moveTo(day: number) {
    const week = getMonday(day)
    if (this.week !== undefined && week > this.week) this.finishWeek()
    this.week = Math.max(week, this.week ?? week)
  }

  /** Returns what was known about the word before. */
  private follow(record: Parameters<typeof addRecord>[1], dayStats: DayStats, day: number): WordSchedule | undefined {
    const { word, dict } = record
    // A dictionary that was removed has no language any more. Its words stay with the English ones, as in the error book.
    const language: LanguageType = idDictionaryMap[dict]?.language ?? 'en'
    const key = getScheduleKey(language, word)
    const old = this.words.get(key)
    if (!old) dayStats.newWordCount += 1
    const schedule = addRecord(old, record, language, language === 'en' ? this.forgottenDays.get(word)?.get(day) : undefined)
    this.words.set(key, schedule)
    if (old) this.stages[getStage(old)] -= 1
    this.stages[getStage(schedule)] += 1
    return old
  }

  private finishWeek() {
    if (this.week !== undefined) this.stats.growth.push({ day: this.week + 6, stages: [...this.stages] })
  }

  finish() {
    this.finishWeek()
    this.stats.words = Array.from(this.words.values())
  }
}

type Weeks = Stats['weeks']

function addChapter(
  stats: Stats,
  weeks: Weeks,
  { dict, chapter, timeStamp, time, wordCount, correctCount, wrongCount, ...record }: IChapterRecord,
) {
  // Every word was skipped, or the record is broken.
  if (!(wordCount > 0 && time > 0)) return
  const day = toDay(new Date(timeStamp * 1000))

  const seconds = Math.min(time, wordCount * MAX_WORD_TIME)
  stats.seconds += seconds
  getDay(stats, day).seconds += seconds
  if (seconds === time) {
    const week = getOrCreate(weeks, getMonday(day), () => ({ words: 0, seconds: 0, correct: 0, wrong: 0 }))
    week.words += wordCount
    week.seconds += time
    week.correct += correctCount || 0
    week.wrong += wrongCount || 0
  }

  const dictionary = idDictionaryMap[dict]
  if (!dictionary || chapter === null || chapter < 0 || chapter >= dictionary.chapterCount) return
  const share = record.wordNumber > 0 ? (record.correctWordIndexes?.length ?? 0) / record.wordNumber : 0
  const chapters = getOrCreate(stats.chapters, dict, () => new Map<number, number>())
  // After a refresh a record only knows the rest of the chapter, so the best one counts.
  chapters.set(chapter, Math.max(share, chapters.get(chapter) ?? 0))
}

/** Reads all practice records once, and works out everything that the page shows. With a year, only the records of it count. */
export async function collectStats(year?: number): Promise<Stats> {
  const isCounted = (timeStamp: number) => year === undefined || new Date(timeStamp * 1000).getFullYear() === year
  const stats = createStats()

  // Both kinds of records come in the order of the time. Without the database of the cards, the rest is still there.
  const answers = readGivenAnswers(await readAllCards().catch(() => [])).filter(({ timeStamp }) => isCounted(timeStamp))
  const collector = new WordCollector(stats, readForgottenDays(answers))
  let nextAnswer = 0
  const addAnswersUntil = (time: number) => {
    while (nextAnswer < answers.length && answers[nextAnswer].timeStamp <= time) collector.addAnswer(answers[nextAnswer++])
  }

  let lastTime: number | undefined
  for (let lastId = 0; ;) {
    const records = (await db.wordRecords.where(':id').above(lastId).limit(CHUNK_LENGTH).toArray()) as (IWordRecord & { id: number })[]
    records.forEach((record) => {
      const repaired = repairWordRecord(record)
      if (!repaired) return
      lastTime = correctTime(repaired.timeStamp, lastTime)
      if (lastTime === undefined || !isCounted(lastTime)) return
      addAnswersUntil(lastTime)
      collector.add({ ...repaired, timeStamp: lastTime })
    })
    if (records.length < CHUNK_LENGTH) break
    lastId = records[records.length - 1].id
  }
  addAnswersUntil(Infinity)
  collector.finish()

  const weeks: Record<'computer' | 'phone', Weeks> = { computer: stats.weeks, phone: new Map() }
  let lastChapterTime: number | undefined
  await db.chapterRecords.each((record) => {
    if (!Number.isFinite(record.timeStamp)) return
    lastChapterTime = correctTime(record.timeStamp, lastChapterTime)
    if (lastChapterTime !== undefined && isCounted(lastChapterTime))
      addChapter(stats, weeks[record.isPhone ? 'phone' : 'computer'], { ...record, timeStamp: lastChapterTime })
  })
  // The one that shows the longer trend.
  const countFullWeeks = (weeks: Weeks) => Array.from(weeks.values()).filter(({ words }) => words >= MIN_WEEK_WORDS).length
  if (countFullWeeks(weeks.phone) > countFullWeeks(weeks.computer) || weeks.computer.size === 0) stats.weeks = weeks.phone
  if (weeks.phone.size > 0 && weeks.computer.size > 0) stats.weeksFrom = stats.weeks === weeks.phone ? 'phone' : 'computer'
  stats.texts = await collectTexts({
    getDay: (day) => getDay(stats, day),
    hours: stats.hours,
    addKeys: (keys, isPrivate) => addTextKeys(stats, keys, isPrivate),
    isPrivateDict,
    notePhone: () => {
      stats.hasPhone = true
    },
    year,
  })
  return stats
}
