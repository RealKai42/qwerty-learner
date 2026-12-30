import { db } from '.'
import { isKnownWord } from './known-words'
import { ReviewRecord } from './record'
import type { TErrorWordData } from '@/pages/Gallery-N/hooks/useErrorWords'
import { idDictionaryMap } from '@/resources/dictionary'
import { readStoredValue } from '@/store/readStoredValue'
import { getCurrentName } from '@/utils/renamedWords'
import { useEffect, useState } from 'react'

export function useGetLatestReviewRecord(dictID: string) {
  const [wordReviewRecord, setWordReviewRecord] = useState<ReviewRecord | undefined>(undefined)
  useEffect(() => {
    const fetchWordReviewRecords = async () => {
      const record = await getReviewRecords(dictID)
      setWordReviewRecord(record)
    }
    if (dictID) {
      fetchWordReviewRecords().catch((error) => console.error('读取错题复习时出错：', error))
    }
  }, [dictID])
  return wordReviewRecord
}

async function getReviewRecords(dictID: string): Promise<ReviewRecord | undefined> {
  const records = await db.reviewRecords.where('dict').equals(dictID).toArray()

  const savedRecord = records.sort((a, b) => a.createTime - b.createTime).pop()
  // The practice saves each word here and in the local storage, and either can miss one. The browser drops a write to the
  // database that is not done when the page closes, and the local storage can be full.
  const { reviewRecord } = readStoredValue<{ reviewRecord?: ReviewRecord }>('reviewModeInfo', {})
  // Without an id, it never got into the database, and is only here.
  const isUnsaved = reviewRecord && reviewRecord.id === undefined && reviewRecord.dict === dictID && !reviewRecord.isFinished
  if (isUnsaved && reviewRecord.createTime >= (savedRecord?.createTime ?? 0)) return reviewRecord
  if (!savedRecord) return undefined

  const latestRecord =
    reviewRecord && isSameReview(reviewRecord, savedRecord) && !isNewerCopy(savedRecord, reviewRecord) ? reviewRecord : savedRecord
  return latestRecord.isFinished ? undefined : latestRecord
}

const isSameReview = (a: ReviewRecord, b: ReviewRecord) => a.id === b.id && a.createTime === b.createTime

/** Whether `copy` is the same review as `record`, at a later moment. */
export const isNewerCopy = (copy: ReviewRecord, record: ReviewRecord) =>
  isSameReview(copy, record) && (copy.changes ?? 0) > (record.changes ?? 0)

/** The review as it is in the database. */
export const getSavedCopy = async ({ id }: ReviewRecord): Promise<ReviewRecord | undefined> =>
  id === undefined ? undefined : db.reviewRecords.get(id)

/**
 * A step in a review. The place alone does not tell which of two copies is the later one: a review that starts over
 * goes back to the first word.
 */
export const changeReviewRecord = (record: ReviewRecord, change: Partial<ReviewRecord>): ReviewRecord => ({
  ...record,
  ...change,
  changes: (record.changes ?? 0) + 1,
})

/** How many words one review has. */
export const REVIEW_LENGTH = 20

/** The words that the user has not typed without a mistake since their last mistake. The others come after them. */
async function splitByCorrection(dictID: string, allErrorData: TErrorWordData[]) {
  const language = idDictionaryMap[dictID]?.language
  const errorData = allErrorData.filter(({ originData }) => !language || !isKnownWord(originData, language))
  const latestCorrectTimes = new Map<string, number>()
  await db.wordRecords
    .where('dict')
    .equals(dictID)
    .each(({ word: savedWord, wrongCount, timeStamp }) => {
      const word = getCurrentName(dictID, savedWord)
      if (wrongCount === 0) latestCorrectTimes.set(word, Math.max(latestCorrectTimes.get(word) ?? 0, timeStamp))
    })

  const correctTimeOf = ({ word }: TErrorWordData) => latestCorrectTimes.get(word) ?? 0
  const isCorrected = (item: TErrorWordData) => correctTimeOf(item) >= item.latestErrorTime && correctTimeOf(item) > 0
  return {
    pending: errorData.filter((item) => !isCorrected(item)),
    // The one that was typed longest ago comes first.
    corrected: errorData.filter(isCorrected).sort((a, b) => correctTimeOf(a) - correctTimeOf(b)),
  }
}

/** Many and recent mistakes first. */
function sortByMistakes(errorData: TErrorWordData[]): TErrorWordData[] {
  const errorCountWeight = 0.6
  const latestErrorTimeWeight = 0.4

  const scores = new Map(errorData.map((item) => [item, 0]))
  const addRanks = (weight: number, compare: (a: TErrorWordData, b: TErrorWordData) => number) =>
    [...errorData].sort(compare).forEach((item, rank) => scores.set(item, (scores.get(item) ?? 0) + rank * weight))
  addRanks(errorCountWeight, (a, b) => a.errorCount - b.errorCount)
  addRanks(latestErrorTimeWeight, (a, b) => a.latestErrorTime - b.latestErrorTime)

  return [...errorData].sort((a, b) => (scores.get(b) ?? 0) - (scores.get(a) ?? 0))
}

export async function countPendingReviewWords(dictID: string, errorData: TErrorWordData[]) {
  return (await splitByCorrection(dictID, errorData)).pending.length
}

export async function generateNewWordReviewRecord(dictID: string, errorData: TErrorWordData[], { isPendingOnly = false } = {}) {
  // By mistakes alone, every review would have the same words.
  const { pending, corrected } = await splitByCorrection(dictID, errorData)
  const candidates = isPendingOnly ? sortByMistakes(pending) : [...sortByMistakes(pending), ...corrected]
  // The user can know all of them, and still start a review.
  const words = (candidates.length > 0 ? candidates : sortByMistakes(errorData)).slice(0, REVIEW_LENGTH).map((item) => item.originData)
  const record = new ReviewRecord(dictID, words)

  try {
    record.id = await db.reviewRecords.add(record)
  } catch (error) {
    // The browser may be out of space. The practice keeps its own copy of the review, so it can begin all the same.
    console.error('保存错题复习时出错：', error)
  }
  return record
}

/** The practice has a copy in the local storage, so it goes on when this fails. */
export function putWordReviewRecord(record: ReviewRecord) {
  db.reviewRecords.put(record).catch((error) => console.error('保存错题复习的进度时出错：', error))
}
