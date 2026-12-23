import { currentChapterAtom, currentDictIdAtom, isReviewModeAtom } from '@/store'
import { isPracticeListId } from '@/store/wordBookAtom'
import { atom, useAtomValue, useSetAtom } from 'jotai'
import { useCallback } from 'react'

/** The chapter that the user practices with its known words. It is skipped again after a refresh. */
const wholeChapterAtom = atom<string | null>(null)
const chapterKeyAtom = atom((get) => `${get(currentDictIdAtom)}/${get(currentChapterAtom)}`)

/** Only the chapters of a dictionary skip known words. The user chose the words of a list, such as the word book. */
const isSkippingKnownAtom = atom(
  (get) => !get(isReviewModeAtom) && !isPracticeListId(get(currentDictIdAtom)) && get(wholeChapterAtom) !== get(chapterKeyAtom),
)

export function useIsSkippingKnown(): boolean {
  return useAtomValue(isSkippingKnownAtom)
}

export function usePracticeWholeChapter() {
  const chapterKey = useAtomValue(chapterKeyAtom)
  const setWholeChapter = useSetAtom(wholeChapterAtom)
  return useCallback(() => setWholeChapter(chapterKey), [chapterKey, setWholeChapter])
}
