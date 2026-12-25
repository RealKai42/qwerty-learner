import atomForConfig from './atomForConfig'
import atomWithSafeStorage from './atomWithSafeStorage'
import { currentPlaceAtom } from './dictPlaceAtom'
import { readStoredValue } from './readStoredValue'
import { idDictionaryMap } from '@/resources/dictionary'
import type { ErrorHandleType } from '@/typings'
import type { SentenceMode } from '@/utils/db/sentences'
import { atom } from 'jotai'

/** 'auto' types new sentences twice, and shows only the translation in a review. The others stay the same all the time. */
export type SentenceHint = 'auto' | SentenceMode
export const SENTENCE_HINTS: SentenceHint[] = ['auto', 'copy', 'cloze', 'translation', 'dictation']

/** Whole sentences with a voice of the system, or each word as it is typed, with the sounds of Youdao. */
export type ReadingUnit = 'sentence' | 'word'

export const sentenceConfigAtom = atomForConfig('sentenceConfig', {
  hint: 'auto' as SentenceHint,
  onMistake: 'clear' as ErrorHandleType,
  isStrict: false,
  isReadAloud: true,
  readBy: 'sentence' as ReadingUnit,
})

type ChosenDict = { dictId: string; wordDictId: string }

const CHOSEN_KEY = 'sentenceDict'
const chosenDictAtom = atomWithSafeStorage<ChosenDict | null>(CHOSEN_KEY, readStoredValue<ChosenDict | null>(CHOSEN_KEY, null))

/**
 * The dictionary whose sentences are practiced: the one of the words, until the user chooses another. It is kept
 * apart, so that nothing here changes the place in the words. With a new dictionary for the words, the choice ends.
 */
export const sentenceDictIdAtom = atom(
  (get) => {
    const wordDictId = get(currentPlaceAtom)?.dictId ?? 'cet4'
    const chosen = get(chosenDictAtom)
    return chosen?.wordDictId === wordDictId && chosen.dictId in idDictionaryMap ? chosen.dictId : wordDictId
  },
  (get, set, dictId: string) => set(chosenDictAtom, { dictId, wordDictId: get(currentPlaceAtom)?.dictId ?? 'cet4' }),
)
