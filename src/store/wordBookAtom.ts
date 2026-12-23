import type { ChapterProgress, Dictionary, LanguageCategoryType, LanguageType, Word } from '@/typings'
import { calcChapterCount } from '@/utils'
import { atomWithStorage, createJSONStorage } from 'jotai/utils'

/** The value of `currentDictIdAtom` while the word book is practiced. */
export const WORD_BOOK_ID = 'word-book'
/** The value of `currentDictIdAtom` while the error book is practiced. */
export const ERROR_BOOK_ID = 'error-book'

export type PracticeListId = typeof WORD_BOOK_ID | typeof ERROR_BOOK_ID

/** Whether the practiced words are a list of the user instead of a dictionary. */
export function isPracticeListId(dictId: string): dictId is PracticeListId {
  return dictId === WORD_BOOK_ID || dictId === ERROR_BOOK_ID
}

export type PracticeWord = Word & {
  language: LanguageType
  languageCategory: LanguageCategoryType
  // the dictionary the word came from
  dict: string
}

type WordBookPractice = {
  // A copy taken when the practice starts. Removing a word halfway must not
  // move the words of the current chapter. All words share one language.
  // The word book and the error book share it, because only one is practiced at a time.
  words: PracticeWord[]
  // Where the user was before, so the practice does not lose their place.
  previous?: { dictId: string; chapter: number; name: string; progress: ChapterProgress | null }
}

const STORAGE_KEY = 'wordBookPractice'
const EMPTY_PRACTICE: WordBookPractice = { words: [] }
const storage = createJSONStorage<WordBookPractice>(() => localStorage)

// Read at once instead of on mount. An empty first render would look like a
// dictionary without chapters and reset the current chapter.
export const wordBookPracticeAtom = atomWithStorage(STORAGE_KEY, storage.getItem(STORAGE_KEY, EMPTY_PRACTICE) as WordBookPractice, storage)

const LIST_INFO = {
  [WORD_BOOK_ID]: { name: '生词本', description: '收藏的单词', category: '生词本' },
  [ERROR_BOOK_ID]: { name: '错题本', description: '输错过的单词', category: '错题本' },
}

/** The practiced words as a dictionary, or `undefined` when there are none. */
export function toPracticeListDictionary(id: PracticeListId, words: PracticeWord[]): Dictionary | undefined {
  if (words.length === 0) return undefined

  return {
    id,
    ...LIST_INFO[id],
    tags: [],
    url: '',
    length: words.length,
    language: words[0].language,
    languageCategory: words[0].languageCategory,
    chapterCount: calcChapterCount(words.length),
  }
}
