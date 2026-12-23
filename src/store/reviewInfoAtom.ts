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
      const newValue = typeof updater === 'function' ? updater(get(storageAtom)) : updater

      // update reviewRecord to indexdb
      if (newValue.reviewRecord?.id) {
        putWordReviewRecord(newValue.reviewRecord)
      }
      set(storageAtom, newValue)
    },
  )
}
