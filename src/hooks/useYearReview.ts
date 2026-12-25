import atomWithSafeStorage from '@/store/atomWithSafeStorage'
import { db } from '@/utils/db'
import { readArticleRecords } from '@/utils/db/articles'
import { readSentences } from '@/utils/db/sentences'
import { toDay } from '@/utils/review/schedule'
import { MIN_REVIEW_DAYS, REVIEW_YEAR, findDays, isReviewTime } from '@/utils/yearReview'
import { useEffect, useState } from 'react'

/** The year of the review that the user has opened last. Until then, its entry has a dot. */
export const seenReviewAtom = atomWithSafeStorage<number>('seenYearReview', 0)

/** Whether there are enough days. They do not get fewer, so a yes is kept while the site is open. */
let hasEnoughDays = false

async function readHasEnoughDays(): Promise<boolean> {
  const days = await findDays(
    async (from, before) =>
      (
        await db.wordRecords.where('timeStamp').between(from, before, true, false).limit(1).keys()
      )[0] as number | undefined,
    MIN_REVIEW_DAYS,
  )
  if (days.size >= MIN_REVIEW_DAYS) return true
  // These two are new, so there are only a few of them.
  const [sentences, articles] = await Promise.all([readSentences(), readArticleRecords()])
  for (const { timeStamp } of [...sentences.filter(({ isSkipped }) => !isSkipped), ...articles]) {
    const time = new Date(timeStamp * 1000)
    if (time.getFullYear() === REVIEW_YEAR) days.add(toDay(time))
  }
  return days.size >= MIN_REVIEW_DAYS
}

/** Whether the user is offered the review of the year. */
export function useYearReview(): boolean {
  const [isOffered, setIsOffered] = useState(() => hasEnoughDays && isReviewTime(new Date()))

  useEffect(() => {
    if (isOffered || !isReviewTime(new Date())) return
    let isGone = false
    readHasEnoughDays().then(
      (isEnough) => {
        hasEnoughDays = isEnough
        if (!isGone) setIsOffered(isEnough)
      },
      // Without its records there is nothing to review, and nothing to complain about either.
      () => undefined,
    )
    return () => {
      isGone = true
    }
  }, [isOffered])

  return isOffered
}
