import type { DayStats, Stage } from './collect'
import { GAP_LIMITS, getMonday, getStage, getWeekday } from './collect'
import { GROUP_LENGTH } from '@/pages/Sentence/session'
import { libraryArticles } from '@/resources/articles'
import { getChapterTextName, isChapterTextId } from '@/utils/chapterTexts'
import type { IArticleProgress, IArticleRecord } from '@/utils/db/articles'
import { isProgressRow, isRecordRow, readAllProgress, readArticleRecords, readArticleTexts } from '@/utils/db/articles'
import type { ISentenceRecord, SentenceMistake, SentenceMode, WordKeys } from '@/utils/db/sentences'
import { isSentenceRecord, readAllSentences, withValidKeys } from '@/utils/db/sentences'
import { toDay } from '@/utils/review/schedule'
import { getDueSentences, toHistory } from '@/utils/review/sentences'

export type KeyTotals = { correct: number; wrong: number; ms: number }

/** Thumbs on glass and fingers on a keyboard are not as fast, so a speed is of only one of the two. */
export type Device = 'computer' | 'phone'
type PerDevice<Value> = Record<Device, Value>
/** `from` is only there when the user types in both places. */
type DeviceTotals = KeyTotals & { from?: Device }

const getDevice = ({ isPhone }: { isPhone?: boolean }): Device => (isPhone ? 'phone' : 'computer')

export type SentenceItem = {
  /** The word that the sentence is an example of. */
  word: string
  dict: string
  stage: Stage
  mistakeCount: number
}

export type RoundStats = KeyTotals & {
  mode: SentenceMode
  device: Device
  lineCount: number
  /** Whether every sentence of the article was typed. */
  isComplete: boolean
  // 单位为 s
  lastTime: number
}

export type ArticleStats = {
  id: string
  /** Missing for an article that the user has deleted. */
  name?: string
  /** The name in Chinese, for an article of the library. */
  nameZh?: string
  lineCount?: number
  progress?: IArticleProgress
  /** Oldest first. */
  rounds: RoundStats[]
  lastTime: number
}

const isFinishedArticle = ({ progress, rounds }: ArticleStats) =>
  (progress?.finishCount ?? 0) > 0 || rounds.some(({ isComplete }) => isComplete)

/** For the number of articles that the user has read. The text of a chapter is a part of its words, and does not count. */
export const isReadArticle = (article: ArticleStats) => isFinishedArticle(article) && !isChapterTextId(article.id)

export type TroubleWord = { word: string; count: number; isPeeked: boolean }

export type TextStats = {
  /** Whether some typed sentences have their keys, and whether some have none, as the first ones. */
  hasKeys: boolean
  hasNoKeys: boolean
  /** In the order in which they were practiced first. */
  sentences: SentenceItem[]
  /** How many sentences are due for a review. */
  dueCount: number
  /** How often a sentence was typed in each way, and how often without a mistake or a look at a word. */
  modes: Record<SentenceMode, { total: number; clean: number }>
  /** For each of GAP_LIMITS: how often a sentence was typed again without its English, and how often it was right. */
  recall: { total: number; right: number }[]
  sentenceMistakes: TroubleWord[]
  sentenceTotals: KeyTotals & { count: number }
  /** What was typed with the English in view, in the place where the user types more. */
  sentenceCopy: DeviceTotals
  /** The one that was typed last comes first. */
  articles: ArticleStats[]
  articleMistakes: TroubleWord[]
  articleTotals: KeyTotals & { count: number }
  articleCopy: DeviceTotals
  /** What was typed with the English in view, for each week by its Monday. Other ways are slower by thinking, not by typing. */
  weeks: Map<number, KeyTotals>
  /** Where the sentences of the weeks were typed, when the user types in both places. */
  weeksFrom?: Device
}

/** A few sentences would make the fastest week. This is about ten sentences. */
export const MIN_WEEK_KEYS = 500

const MODES: SentenceMode[] = ['copy', 'cloze', 'translation', 'dictation']
const createTotals = () => ({ correct: 0, wrong: 0, ms: 0, count: 0 })
const createCopy = (): PerDevice<KeyTotals> => ({ computer: { correct: 0, wrong: 0, ms: 0 }, phone: { correct: 0, wrong: 0, ms: 0 } })

function pickCopy({ computer, phone }: PerDevice<KeyTotals>): DeviceTotals {
  const device = phone.correct > computer.correct ? 'phone' : 'computer'
  return { ...(device === 'phone' ? phone : computer), from: phone.correct > 0 && computer.correct > 0 ? device : undefined }
}

const addKeys = (totals: KeyTotals, { correctCount, wrongCount, time }: { correctCount: number; wrongCount: number; time: number }) => {
  totals.correct += correctCount
  totals.wrong += wrongCount
  totals.ms += time
}

class Mistakes {
  private words = new Map<string, TroubleWord>()

  add(mistakes: SentenceMistake[]) {
    mistakes.forEach(({ word, count, isPeeked }) => {
      const key = word.toLowerCase()
      const old = this.words.get(key)
      this.words.set(key, { word: old?.word ?? word, count: (old?.count ?? 0) + count, isPeeked: !!(old?.isPeeked || isPeeked) })
    })
  }

  /** Most mistakes first. */
  get list() {
    return Array.from(this.words.values()).sort((a, b) => b.count - a.count || (a.word < b.word ? -1 : 1))
  }
}

type DayContext = {
  getDay: (day: number) => DayStats
  hours: number[][]
  weeks: PerDevice<Map<number, KeyTotals>>
  /** Tells that some sentences are not in the statistics of keys and fingers, because they were typed on a phone. */
  notePhone: () => void
  /** For the statistics of keys and fingers. */
  addKeys: (keys: WordKeys[], isPrivate: boolean) => void
  isPrivateDict: (dict: string) => boolean
  /** Only the records of this year count, if there is one. */
  year?: number
}

/** What every typed sentence adds, of a dictionary or of an article. Returns the day. */
function addTyped(
  stats: TextStats,
  { getDay, hours, weeks, notePhone, addKeys: addWordKeys }: DayContext,
  record: Pick<ISentenceRecord, 'timeStamp' | 'time' | 'correctCount' | 'wrongCount' | 'mistakes' | 'mode' | 'keys' | 'isPhone'>,
  isPrivate: boolean,
) {
  if (record.isPhone) notePhone()
  else if (record.keys) {
    stats.hasKeys = true
    addWordKeys(record.keys, isPrivate)
  } else stats.hasNoKeys = true
  const time = new Date(record.timeStamp * 1000)
  const day = toDay(time)
  const dayStats = getDay(day)
  dayStats.letters += record.correctCount
  dayStats.seconds += record.time / 1000
  record.mistakes.forEach(({ word, count }) => dayStats.mistakes.set(word, (dayStats.mistakes.get(word) ?? 0) + Math.max(count, 1)))
  hours[getWeekday(day)][time.getHours()] += record.correctCount
  if (record.mode === 'copy') {
    const monday = getMonday(day)
    const ofDevice = weeks[getDevice(record)]
    const week = ofDevice.get(monday) ?? { correct: 0, wrong: 0, ms: 0 }
    addKeys(week, record)
    ofDevice.set(monday, week)
  }
  return { day, dayStats }
}

/** The clock was wrong for a while. Nothing tells the real time, so such a record counts as typed now. */
const withTime = <T extends { timeStamp: number; id: string }>(records: T[]): T[] => {
  const now = Math.floor(Date.now() / 1000)
  return records
    .map((record) => ({ ...record, timeStamp: Math.min(record.timeStamp, now) }))
    .sort((a, b) => a.timeStamp - b.timeStamp || (a.id < b.id ? -1 : 1))
}

function collectSentences(stats: TextStats, context: DayContext, records: ISentenceRecord[]) {
  const history = toHistory(records)
  // One visit reviews no more than a group.
  stats.dueCount = Math.min(getDueSentences(history).length, GROUP_LENGTH)

  const items = new Map<string, SentenceItem>()
  const lastDays = new Map<string, number>()
  const mistakes = new Mistakes()
  const copy = createCopy()
  withTime(records).forEach((record) => {
    const { word, dict, mode, isSkipped } = record
    if (isSkipped) return
    const { day, dayStats } = addTyped(stats, context, record, context.isPrivateDict(dict))
    dayStats.sentences.add(word)
    addKeys(stats.sentenceTotals, record)
    if (mode === 'copy') addKeys(copy[getDevice(record)], record)
    stats.sentenceTotals.count += 1
    mistakes.add(record.mistakes)

    const isClean = record.mistakes.length === 0
    stats.modes[mode].total += 1
    if (isClean) stats.modes[mode].clean += 1

    const lastDay = lastDays.get(word)
    if (lastDay !== undefined && day > lastDay && (mode === 'translation' || mode === 'dictation')) {
      const recall = stats.recall[GAP_LIMITS.findIndex((limit) => day - lastDay <= limit)]
      recall.total += 1
      if (isClean) recall.right += 1
    }
    lastDays.set(word, day)

    const item = items.get(word) ?? { word, dict, stage: 0, mistakeCount: 0 }
    item.mistakeCount += record.mistakes.length
    items.set(word, item)
  })
  items.forEach((item) => {
    const schedule = history.schedules.get(item.word)
    if (schedule) item.stage = getStage(schedule)
  })
  stats.sentenceCopy = pickCopy(copy)
  stats.sentences = Array.from(items.values())
  stats.sentenceMistakes = mistakes.list
}

function collectArticles(
  stats: TextStats,
  context: DayContext,
  records: IArticleRecord[],
  progress: IArticleProgress[],
  names: Map<string, string>,
) {
  const mistakes = new Mistakes()
  const copy = createCopy()
  const libraryIds = new Set(libraryArticles.map(({ id }) => id))
  const progressOf = new Map(progress.map((item) => [item.id, item]))
  /** The last record of each sentence in each round of each article. */
  const rounds = new Map<string, Map<string, Map<number, IArticleRecord>>>()
  withTime(records).forEach((record) => {
    const { dayStats } = addTyped(stats, context, record, !libraryIds.has(record.article) && !isChapterTextId(record.article))
    dayStats.articles.set(record.article, (dayStats.articles.get(record.article) ?? 0) + 1)
    addKeys(stats.articleTotals, record)
    if (record.mode === 'copy') addKeys(copy[getDevice(record)], record)
    stats.articleTotals.count += 1
    mistakes.add(record.mistakes)

    let ofArticle = rounds.get(record.article)
    if (!ofArticle) rounds.set(record.article, (ofArticle = new Map()))
    let ofRound = ofArticle.get(record.round)
    if (!ofRound) ofArticle.set(record.round, (ofRound = new Map()))
    ofRound.set(record.line, record)
  })

  stats.articleCopy = pickCopy(copy)
  stats.articles = Array.from(rounds, ([id, ofArticle]): ArticleStats => {
    const library = libraryArticles.find((article) => article.id === id)
    const lineCount = library?.lineCount ?? progressOf.get(id)?.lineCount
    const roundStats = Array.from(ofArticle.values(), (lines): RoundStats => {
      const typed = Array.from(lines.values())
      const round = { correct: 0, wrong: 0, ms: 0 }
      typed.forEach((record) => addKeys(round, record))
      // A round can change its way to type. The one of most sentences says how it was typed.
      const mode = MODES.map((mode) => ({ mode, count: typed.filter((record) => record.mode === mode).length })).sort(
        (a, b) => b.count - a.count,
      )[0].mode
      return {
        ...round,
        mode,
        device: typed.filter(({ isPhone }) => isPhone).length > typed.length / 2 ? 'phone' : 'computer',
        lineCount: typed.length,
        isComplete: lineCount !== undefined && typed.length >= lineCount,
        lastTime: Math.max(...typed.map(({ timeStamp }) => timeStamp)),
      }
    }).sort((a, b) => a.lastTime - b.lastTime)
    return {
      id,
      name: library?.title ?? names.get(id) ?? getChapterTextName(id),
      nameZh: library?.titleZh,
      lineCount,
      // It does not tell when the article was finished, so for one year only the typed sentences count.
      progress: context.year === undefined ? progressOf.get(id) : undefined,
      rounds: roundStats,
      lastTime: roundStats[roundStats.length - 1].lastTime,
    }
  }).sort((a, b) => b.lastTime - a.lastTime)
  stats.articleMistakes = mistakes.list
}

/** Reads the sentences of the dictionaries and of the articles, and adds them to the days and hours of the words. */
export async function collectTexts(context: Omit<DayContext, 'weeks'>): Promise<TextStats> {
  const stats: TextStats = {
    sentences: [],
    dueCount: 0,
    modes: {
      copy: { total: 0, clean: 0 },
      cloze: { total: 0, clean: 0 },
      translation: { total: 0, clean: 0 },
      dictation: { total: 0, clean: 0 },
    },
    recall: GAP_LIMITS.map(() => ({ total: 0, right: 0 })),
    sentenceMistakes: [],
    sentenceTotals: createTotals(),
    sentenceCopy: createCopy().computer,
    articles: [],
    articleMistakes: [],
    articleTotals: createTotals(),
    articleCopy: createCopy().computer,
    weeks: new Map(),
    hasKeys: false,
    hasNoKeys: false,
  }
  const [sentences, records, progress, texts] = await Promise.all([
    readAllSentences(),
    readArticleRecords(),
    readAllProgress(),
    readArticleTexts(),
  ])
  const weeks: DayContext['weeks'] = { computer: new Map(), phone: new Map() }
  const withWeeks = { ...context, weeks }
  const now = Date.now() / 1000
  const isCounted = ({ timeStamp }: { timeStamp: number }) =>
    context.year === undefined || new Date(Math.min(timeStamp, now) * 1000).getFullYear() === context.year
  // One broken row must not hide all others. The app only saves whole ones, but a database can hold anything.
  collectSentences(stats, withWeeks, sentences.filter(isSentenceRecord).filter(isCounted).map(withValidKeys))
  collectArticles(
    stats,
    withWeeks,
    records.filter(isRecordRow).filter(isCounted).map(withValidKeys),
    progress.filter(isProgressRow),
    new Map(texts.filter((text) => typeof text?.id === 'string').map(({ id, name }) => [id, name])),
  )
  // The one that shows the longer trend.
  const countWeeks = (device: Device) => Array.from(weeks[device].values()).filter(({ correct }) => correct >= MIN_WEEK_KEYS).length
  const device = countWeeks('phone') > countWeeks('computer') || weeks.computer.size === 0 ? 'phone' : 'computer'
  stats.weeks = weeks[device]
  if (weeks.phone.size > 0 && weeks.computer.size > 0) stats.weeksFrom = device
  return stats
}

/** Standard words per minute: five characters are a word, as in the results of the sentences and the articles. */
export const getTextSpeed = ({ correct, ms }: KeyTotals) => (ms > 0 ? correct / 5 / (ms / 60_000) : 0)
export const getTextAccuracy = ({ correct, wrong }: KeyTotals) => (correct + wrong > 0 ? correct / (correct + wrong) : 1)
