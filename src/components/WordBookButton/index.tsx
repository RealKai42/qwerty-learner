import { currentDictInfoAtom } from '@/store'
import { WORD_BOOK_ID } from '@/store/wordBookAtom'
import type { Word } from '@/typings'
import type { IWordBookEntry } from '@/utils/db/record'
import { useIsInWordBook, useToggleWordBook } from '@/utils/db/word-book'
import { useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'
import IconBookmark from '~icons/tabler/bookmark'
import IconBookmarkFilled from '~icons/tabler/bookmark-filled'

/** The saved state of a word of the current practice, and a function to change it. */
export function useWordBookToggle(word: Word) {
  const { id, language, languageCategory } = useAtomValue(currentDictInfoAtom)
  // A word practiced from the word book keeps the dictionary it came from.
  const dict = id === WORD_BOOK_ID ? (word as Word & Partial<IWordBookEntry>).dict ?? id : id

  const isSaved = useIsInWordBook(word, language)
  const toggle = useToggleWordBook(word, { id: dict, language, languageCategory })
  return { isSaved, toggle }
}

type WordBookButtonProps = {
  isSaved: boolean
  onToggle: () => void
  className?: string
}

export function WordBookButton({ isSaved, onToggle, className = '' }: WordBookButtonProps) {
  const { t } = useTranslation()
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      aria-label={t(isSaved ? 'wordBook.remove' : 'wordBook.add')}
      aria-pressed={isSaved}
      className={`flex items-center justify-center rounded-md text-xl transition duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 active:scale-90 motion-reduce:transform-none ${
        isSaved ? 'text-indigo-500' : 'text-gray-400 hover:text-indigo-500'
      } ${className}`}
    >
      {isSaved ? <IconBookmarkFilled /> : <IconBookmark />}
    </button>
  )
}
