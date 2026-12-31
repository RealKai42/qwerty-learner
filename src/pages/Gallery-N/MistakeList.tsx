import type { TErrorWordData } from './hooks/useErrorWords'
import BookRow from '@/components/BookRow'
import { LoadingUI } from '@/components/Loading'
import { getPronunciationText } from '@/components/WordPronunciationIcon'
import type { Dictionary } from '@/typings'
import { getPlainWord } from '@/utils/writtenWord'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

type MistakeListProps = {
  dictionary: Dictionary
  words: TErrorWordData[]
  isLoading: boolean
  error: unknown
  onDelete: (word: string) => void
}

/** The words of one dictionary that went wrong, in the rows of the error book, with the most mistakes first. */
export default function MistakeList({ dictionary, words, isLoading, error, onDelete }: MistakeListProps) {
  const { t } = useTranslation()
  const sorted = useMemo(() => [...words].sort((a, b) => b.errorCount - a.errorCount), [words])

  if (sorted.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground phone:py-10">
        {isLoading ? <LoadingUI /> : error ? t('gallery.loadFailed') : t('gallery.noMistakes')}
      </div>
    )
  }

  return (
    <ul className="customized-scrollbar -mx-2.5 h-full overflow-y-auto select-text not-phone:scroll-fade not-phone:pb-6 phone:mx-0 phone:h-auto phone:overflow-visible">
      {sorted.map(({ word, originData, notation, trans, errorCount, errorChar }) => (
        <BookRow
          key={word}
          word={word}
          notation={notation}
          sound={{
            text: getPronunciationText(originData, dictionary.language),
            language: dictionary.language,
            accent: dictionary.accent,
            notation: originData.notation,
          }}
          meaning={trans.join('；')}
          note={
            errorChar.length > 0 && (
              <span title={t('gallery.mistypedLetters')}>
                {t('gallery.mistypedLetters')} <span className="font-mono text-secondary-foreground">{errorChar.join(' ')}</span>
              </span>
            )
          }
          value={t('errorBook.mistakeCount', { count: errorCount })}
          remove={{
            label: t('errorBook.deleteWord', { word: getPlainWord({ name: word, notation }, dictionary.language) }),
            title: t('errorBook.delete'),
            onClick: () => onDelete(word),
          }}
        />
      ))}
    </ul>
  )
}
