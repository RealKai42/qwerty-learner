import type { ChapterProgress, Dictionary } from '@/typings'
import { calcChapterCount } from '@/utils'
import type { IWordBookEntry } from '@/utils/db/record'
import { atom } from 'jotai'
import { atomWithStorage, createJSONStorage } from 'jotai/utils'

/** The value of `currentDictIdAtom` while the word book is practiced. */
export const WORD_BOOK_ID = 'word-book'

type WordBookPractice = {
  // A copy taken when the practice starts. Removing a word halfway must not
  // move the words of the current chapter. All words share one language.
  words: IWordBookEntry[]
  // Where the user was before, so the practice does not lose their place.
  previous?: { dictId: string; chapter: number; name: string; progress: ChapterProgress | null }
}

const STORAGE_KEY = 'wordBookPractice'
const EMPTY_PRACTICE: WordBookPractice = { words: [] }
const storage = createJSONStorage<WordBookPractice>(() => localStorage)

// Read at once instead of on mount. An empty first render would look like a
// dictionary without chapters and reset the current chapter.
export const wordBookPracticeAtom = atomWithStorage(STORAGE_KEY, storage.getItem(STORAGE_KEY, EMPTY_PRACTICE) as WordBookPractice, storage)

/** The practiced words as a dictionary, or `undefined` when there are none. */
export const wordBookDictAtom = atom<Dictionary | undefined>((get) => {
  const { words } = get(wordBookPracticeAtom)
  if (words.length === 0) return undefined

  return {
    id: WORD_BOOK_ID,
    name: '生词本',
    description: '收藏的单词',
    category: '生词本',
    tags: [],
    url: '',
    length: words.length,
    language: words[0].language,
    languageCategory: words[0].languageCategory,
    chapterCount: calcChapterCount(words.length),
  }
})
