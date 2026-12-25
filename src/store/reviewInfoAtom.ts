import { readStoredValue } from './readStoredValue'
import { createSameValueStorage } from './sameValueStorage'
import type { ReviewRecord } from '@/utils/db/record'
import { putWordReviewRecord } from '@/utils/db/review-record'
import { atom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'

type TReviewInfoAtomData = {
  isReviewMode: boolean
  reviewRecord: ReviewRecord | undefined
  /** Where the user was before the review, to go back there after it. */
  returnTo?: { dictId: string; chapter: number }
}

export function reviewInfoAtom(initialValue: TReviewInfoAtomData) {
  const storage = createSameValueStorage<TReviewInfoAtomData>()
  const storageAtom = atomWithStorage('reviewModeInfo', readStoredValue('reviewModeInfo', initialValue, storage), storage)

  return atom(
    (get) => {
      return get(storageAtom)
    },
    (get, set, updater: TReviewInfoAtomData | ((oldValue: TReviewInfoAtomData) => TReviewInfoAtomData)) => {
      const oldValue = get(storageAtom)
      const newValue = typeof updater === 'function' ? updater(oldValue) : updater
      if (newValue === oldValue) return

      // update reviewRecord to indexdb. One that has not changed here can be older than the saved one.
      if (newValue.reviewRecord?.id && newValue.reviewRecord !== oldValue.reviewRecord) {
        putWordReviewRecord(newValue.reviewRecord)
      }
      set(storageAtom, newValue)
    },
  )
}
