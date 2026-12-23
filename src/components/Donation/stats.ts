import type { ChapterResult, PracticeStats } from './rules'
import type { TypingState } from '@/pages/Typing/store/type'
import { idDictionaryMap } from '@/resources/dictionary'
import type { Dictionary } from '@/typings'
import { db } from '@/utils/db'
import dayjs from 'dayjs'

export async function readPracticeStats(): Promise<PracticeStats> {
  const [chapters, words, timeStamps] = await Promise.all([
    db.chapterRecords.count(),
    db.wordRecords.count(),
    db.wordRecords.orderBy('timeStamp').keys(),
  ])
  const days = new Set<string>()
  // Finding the day is slow for tens of thousands of words, so look at one word per hour.
  let lastHour = -1
  for (const timeStamp of timeStamps as number[]) {
    const hour = Math.floor(timeStamp / 3600)
    if (hour === lastHour) continue
    lastHour = hour
    days.add(dayjs.unix(timeStamp).format('YYYY-MM-DD'))
  }

  let streak = 0
  for (let day = dayjs(); days.has(day.format('YYYY-MM-DD')); day = day.subtract(1, 'day')) streak += 1

  return { chapters, words, practiceDays: days.size, streak }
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
    accuracy: state.timerData.accuracy,
    wpm: state.timerData.wpm,
  }
  if (isReview) return result

  const records = (await db.chapterRecords.where('dict').equals(dictionary.id).sortBy('timeStamp')).filter(
    ({ chapter }) => chapter !== null && chapter >= 0,
  )
  if (new Set(records.map(({ chapter }) => chapter)).size >= dictionary.chapterCount) {
    result.finishedDictionary = { id: dictionary.id, name, chapters: dictionary.chapterCount }
  }

  const recent = records
    .slice(0, -1)
    .filter(({ correctCount, time }) => correctCount > 0 && time > 0)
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

/** Words from the built-in dictionaries that were practiced last. They go into the picture. */
export async function readPracticedWords(): Promise<string[]> {
  const records = await db.wordRecords.orderBy('timeStamp').reverse().limit(2000).toArray()
  return Array.from(new Set(records.filter(({ dict }) => dict in idDictionaryMap).map(({ word }) => word)))
}
