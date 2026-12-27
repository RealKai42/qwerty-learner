import { useCurrentEntry } from './currentEntries'
import { WordDetail, WordDialog } from '@/components/WordDetail'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import type { IWordBookEntry } from '@/utils/db/record'
import { useTranslation } from 'react-i18next'

type EntryDetailProps = {
  entry: IWordBookEntry | null
  onClose: () => void
}

/** A saved word, with its sentence and how it is used. */
export default function EntryDetail({ entry, onClose }: EntryDetailProps) {
  const { t } = useTranslation()
  return (
    <WordDialog item={entry} getName={({ name }) => name} getLabel={({ name }) => t('wordBook.openWord', { word: name })} onClose={onClose}>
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
