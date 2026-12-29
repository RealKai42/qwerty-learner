import type { ChapterResult, PracticeStats } from './rules'
import type { Article, Results } from '@/pages/Articles/article'
import type { Session } from '@/pages/Sentence/session'
import { getItems } from '@/pages/Sentence/session'
import { getTotals } from '@/pages/Sentence/totals'
import { getAccuracy } from '@/pages/Typing/store'
import type { TypingState } from '@/pages/Typing/store/type'
import { idDictionaryMap } from '@/resources/dictionary'
import type { Dictionary } from '@/typings'
import { db } from '@/utils/db'
import { readArticleRecords } from '@/utils/db/articles'
import { readAllCards } from '@/utils/db/cards'
import { MISSED_PRACTICE_CHAPTER } from '@/utils/db/record'
import { readSentences } from '@/utils/db/sentences'
import { readGivenAnswers } from '@/utils/memorize/answers'
import dayjs from 'dayjs'

async function readDays(): Promise<{ days: Set<string>; sentences: number }> {
  const [timeStamps, examples, articleSentences, cards] = await Promise.all([
    db.wordRecords.orderBy('timeStamp').keys(),
    readSentences(),
    readArticleRecords(),
    readAllCards().catch(() => []),
  ])
  const days = new Set<string>()
  // Finding the day is slow for tens of thousands of words, so look at one of them per hour.
  let lastHour = -1
  const sentences = [...examples.filter(({ isSkipped }) => !isSkipped), ...articleSentences]
  for (const timeStamp of [...(timeStamps as number[]), ...[...sentences, ...readGivenAnswers(cards)].map(({ timeStamp }) => timeStamp)]) {
    const hour = Math.floor(timeStamp / 3600)
    if (hour === lastHour) continue
    lastHour = hour
    days.add(dayjs.unix(timeStamp).format('YYYY-MM-DD'))
  }
  return { days, sentences: sentences.length }
}

/** The days with practice of words, on cards too, of sentences or articles, as `YYYY-MM-DD`. */
export async function readPracticeDays(): Promise<Set<string>> {
  return (await readDays()).days
}

export async function readPracticeStats(): Promise<PracticeStats> {
  const [records, missedPractices, words, { days, sentences }] = await Promise.all([
    db.chapterRecords.count(),
    db.chapterRecords.where({ chapter: MISSED_PRACTICE_CHAPTER }).count(),
    db.wordRecords.count(),
    readDays(),
  ])

  let streak = 0
  for (let day = dayjs(); days.has(day.format('YYYY-MM-DD')); day = day.subtract(1, 'day')) streak += 1

  return { chapters: records - missedPractices, words, sentences, practiceDays: days.size, streak }
}

/** Call this after the chapter is saved. */
export async function readChapterResult(
  state: TypingState,
  dictionary: Dictionary,
  name: string,
  isReview: boolean,
): Promise<ChapterResult> {
  const { words, userInputLogs } = state.chapterData
  const result: ChapterResult = {
    words: words.length,
    practicedWords: userInputLogs.filter((log) => log.correctCount > 0 || log.wrongCount > 0).length,
    wrongWords: userInputLogs.filter((log) => log.wrongCount > 0).length,
    accuracy: getAccuracy(state.chapterData),
    wpm: state.timerData.wpm,
  }
  if (isReview) return result

  const records = (await db.chapterRecords.where('dict').equals(dictionary.id).sortBy('timeStamp')).filter(
    ({ chapter }) => chapter !== null && chapter >= 0,
  )
  if (new Set(records.map(({ chapter }) => chapter)).size >= dictionary.chapterCount) {
    result.finishedDictionary = { id: dictionary.id, name, chapters: dictionary.chapterCount }
  }

  // Typing on a phone and on a keyboard is not equally fast, so each is only compared with itself.
  const isPhone = !!records[records.length - 1]?.isPhone
  const recent = records
    .slice(0, -1)
    .filter((record) => record.correctCount > 0 && record.time > 0 && !!record.isPhone === isPhone)
    .slice(-10)
  if (recent.length > 0 && !state.isMissingStats) {
    const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
    result.recent = {
      chapters: recent.length,
      accuracy: average(recent.map(({ correctCount, wrongCount }) => (correctCount / (correctCount + wrongCount)) * 100)),
      wpm: average(recent.map(({ wordCount, time }) => (wordCount / time) * 60)),
    }
  }
  return result
}

export function toSentenceResult(session: Session): ChapterResult {
  const { count, cleanCount, accuracy, wpm } = getTotals(session)
  return {
    isSentences: true,
    words: getItems(session).length,
    practicedWords: count,
    wrongWords: count - cleanCount,
    accuracy,
    wpm,
  }
}

export function toArticleResult({ id, lines }: Article, results: Results): ChapterResult {
  const { count, cleanCount, accuracy, wpm } = getTotals({ results: Object.fromEntries(results) })
  return { isSentences: true, article: id, words: lines.length, practicedWords: count, wrongWords: count - cleanCount, accuracy, wpm }
}

/** Words from the built-in dictionaries that were practiced last. They go into the picture. */
export async function readPracticedWords(): Promise<string[]> {
  const records = await db.wordRecords.orderBy('timeStamp').reverse().limit(2000).toArray()
  return Array.from(new Set(records.filter(({ dict }) => dict in idDictionaryMap).map(({ word }) => word)))
}
