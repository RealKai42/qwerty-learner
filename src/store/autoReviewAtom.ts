import atomForConfig from './atomForConfig'
import { currentDictIdAtom, currentDictInfoAtom, isReviewModeAtom } from '@/store'
import { isPracticeListId } from '@/store/wordBookAtom'
import { db } from '@/utils/db'
import { atom } from 'jotai'

/** `null` until it is known whether the user has practiced before. */
export const autoReviewConfigAtom = atomForConfig('autoReview', {
  isOpen: null as boolean | null,
  /** The user knows the site from before this switch, and has not heard of it yet. */
  isTipDue: false as boolean,
})

/** Whether each chapter ends with some words from earlier, typed from memory. */
export const isAutoReviewAtom = atom(
  (get) => get(autoReviewConfigAtom).isOpen === true,
  (_get, set, isOpen: boolean) => set(autoReviewConfigAtom, { isOpen, isTipDue: false }),
)

/** The words of a list were chosen by the user, and the signs of a program are not learned by their meaning. */
export const canAutoReviewAtom = atom(
  (get) => !get(isReviewModeAtom) && !isPracticeListId(get(currentDictIdAtom)) && get(currentDictInfoAtom).language !== 'code',
)

/** On for a new user. Nothing changes for the ones who have practiced before, until they turn it on. */
export const chooseAutoReviewAtom = atom(null, async (get, set) => {
  if (get(autoReviewConfigAtom).isOpen !== null) return
  const hasPracticed = (await db.wordRecords.limit(1).count()) > 0
  // The user can have used the switch in the meantime.
  if (get(autoReviewConfigAtom).isOpen === null) set(autoReviewConfigAtom, { isOpen: !hasPracticed, isTipDue: hasPracticed })
})
