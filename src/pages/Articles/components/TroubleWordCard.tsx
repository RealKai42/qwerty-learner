import type { TroubleWord } from '../../Sentence/session'
import { useTextLanguage } from '../../Sentence/textLanguage'
import type { Meaning } from '../meanings'
import { useMeaning } from '../useMeaning'
import { WordBookButton } from '@/components/WordBookButton'
import { idDictionaryMap } from '@/resources/dictionary'
import { useIsInWordBook, useToggleWordBook } from '@/utils/db/word-book'
import { useTranslation } from 'react-i18next'

/** A word that the user got wrong, with its meaning. The user can save it to the word book. */
export default function TroubleWordCard({ word, count, isLooked, known }: TroubleWord & { known?: Meaning; isLooked?: boolean }) {
  const { t } = useTranslation()
  const language = useTextLanguage()
  const found = useMeaning(word, known)
  const text =
    found?.text ??
    (count > 0 ? t('sentence.result.mistakes', { total: count }) : t(isLooked ? 'study.end.looked' : 'sentence.result.peeked'))

  return (
    <li className="flex items-center gap-1 rounded-lg border border-border py-2.5 pr-1.5 pl-3.5">
      <span className="min-w-0 flex-1">
        <span lang={language} translate="no" className="block truncate font-mono text-[17px] font-semibold text-foreground">
          {word}
        </span>
        <span title={found?.text} className="mt-0.5 block truncate text-[13px] text-muted-foreground">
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
