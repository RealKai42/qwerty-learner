import { ICON_BUTTON } from '@/components/ui/styles'
import { currentDictInfoAtom } from '@/store'
import type { PracticeWord } from '@/store/wordBookAtom'
import { isPracticeListId } from '@/store/wordBookAtom'
import type { Word } from '@/typings'
import { useIsInWordBook, useToggleWordBook } from '@/utils/db/word-book'
import { useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'
import IconBookmark from '~icons/tabler/bookmark'
import IconBookmarkFilled from '~icons/tabler/bookmark-filled'

/** The dictionary that a word of the current practice belongs to. */
export function useWordSource(word: Word) {
  const { id, language, languageCategory } = useAtomValue(currentDictInfoAtom)
  // A word practiced from the word book or the error book keeps the dictionary it came from.
  const dict = isPracticeListId(id) ? ((word as Word & Partial<PracticeWord>).dict ?? id) : id
  return { id: dict, language, languageCategory }
}

/** The saved state of a word of the current practice, and a function to change it. */
export function useWordBookToggle(word: Word) {
  const source = useWordSource(word)
  const isSaved = useIsInWordBook(word, source.language)
  const toggle = useToggleWordBook(word, source)
  return { isSaved, toggle }
}

type WordBookButtonProps = {
  isSaved: boolean
  onToggle: () => void
}

export function WordBookButton({ isSaved, onToggle }: WordBookButtonProps) {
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
      className={`${ICON_BUTTON} ${isSaved ? 'text-indigo-600! dark:text-indigo-300!' : ''}`}
    >
      {isSaved ? <IconBookmarkFilled className="h-[18px] w-[18px]" /> : <IconBookmark className="h-[18px] w-[18px]" />}
    </button>
  )
}
