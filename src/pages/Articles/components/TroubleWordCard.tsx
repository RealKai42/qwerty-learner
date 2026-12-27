import type { TroubleWord } from '../../Sentence/session'
import type { Meaning } from '../meanings'
import { useMeaning } from '../useMeaning'
import { WordBookButton } from '@/components/WordBookButton'
import { idDictionaryMap } from '@/resources/dictionary'
import { useIsInWordBook, useToggleWordBook } from '@/utils/db/word-book'
import { useTranslation } from 'react-i18next'

/** A word that the user got wrong, with its meaning. The user can save it to the word book. */
export default function TroubleWordCard({ word, count }: TroubleWord) {
  const { t } = useTranslation()
  const found = useMeaning(word)
  const text = found?.text ?? (count > 0 ? t('sentence.result.mistakes', { total: count }) : t('sentence.result.peeked'))

  return (
    <li className="flex items-center gap-1 rounded-lg border border-gray-200 py-2.5 pl-3.5 pr-1.5 dark:border-gray-700">
      <span className="min-w-0 flex-1">
        <span lang="en" translate="no" className="block truncate font-mono text-[17px] font-semibold text-gray-900 dark:text-gray-100">
          {word}
        </span>
        <span title={found?.text} className="mt-0.5 block truncate text-[13px] text-gray-500 dark:text-gray-400">
          {text}
        </span>
      </span>
      {found && <SaveButton meaning={found.meaning} />}
    </li>
  )
}

/** Puts the word into the word book. */
export function SaveButton({ meaning: { word, dict } }: { meaning: Meaning }) {
  const dictionary = idDictionaryMap[dict]
  const isSaved = useIsInWordBook(word, dictionary.language)
  const toggle = useToggleWordBook(word, dictionary)
  return <WordBookButton isSaved={isSaved} onToggle={toggle} />
}
