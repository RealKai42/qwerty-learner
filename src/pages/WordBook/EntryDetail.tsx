import { useCurrentEntry } from './currentEntries'
import { WordDetail, WordDialog } from '@/components/WordDetail'
import WrittenWord from '@/components/WrittenWord'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import type { IWordBookEntry } from '@/utils/db/record'
import { getPlainWord } from '@/utils/writtenWord'
import { useTranslation } from 'react-i18next'

type EntryDetailProps = {
  entry: IWordBookEntry | null
  onClose: () => void
}

/** A saved word, with its sentence and how it is used. */
export default function EntryDetail({ entry, onClose }: EntryDetailProps) {
  const { t } = useTranslation()
  return (
    <WordDialog
      item={entry}
      getName={({ name, notation, language }) => (
        <WrittenWord name={name} notation={notation} language={language} isStacked typedClassName="text-base leading-6" />
      )}
      getLabel={(shown) => t('wordBook.openWord', { word: getPlainWord(shown, shown.language) })}
      onClose={onClose}
    >
      {(shown) => <Detail entry={shown} />}
    </WordDialog>
  )
}

function Detail({ entry }: { entry: IWordBookEntry }) {
  const word = useCurrentEntry(entry)
  const dict = idDictionaryMap[entry.dict]
  return (
    <>
      <WordDetail word={word} dictId={dict?.id} language={entry.language} />
      {dict && <p className="mt-5 pb-3 text-[13px] text-muted-foreground phone:mt-4 phone:pb-0">{getDictionaryName(dict)}</p>}
    </>
  )
}
