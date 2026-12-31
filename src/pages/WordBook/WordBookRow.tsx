import { useCurrentEntry } from './currentEntries'
import BookRow from '@/components/BookRow'
import { getPronunciationText } from '@/components/WordPronunciationIcon'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import type { IWordBookEntry } from '@/utils/db/record'
import { getPlainWord } from '@/utils/writtenWord'
import dayjs from 'dayjs'
import { useTranslation } from 'react-i18next'

type WordBookRowProps = {
  entry: IWordBookEntry
  removeText: string
  onOpen: () => void
  onRemove: () => void
}

export default function WordBookRow({ entry, removeText, onOpen, onRemove }: WordBookRowProps) {
  const { t, i18n } = useTranslation()
  const { trans } = useCurrentEntry(entry)
  const dict = idDictionaryMap[entry.dict]
  const name = getPlainWord(entry, entry.language)
  const added = dayjs(entry.addedAt)
  const isThisYear = added.year() === dayjs().year()
  // A date of this year needs no year. An older one needs no day.
  const formats = i18n.language === 'en' ? ['MMM D', 'MMM YYYY'] : ['M 月 D 日', 'YYYY 年 M 月']

  return (
    <BookRow
      word={entry.name}
      notation={entry.notation}
      sound={{
        text: getPronunciationText(entry, entry.language),
        language: entry.language,
        accent: dict?.accent,
        notation: entry.notation,
      }}
      meaning={trans.join('；')}
      note={dict ? getDictionaryName(dict) : entry.dict}
      value={
        <time dateTime={added.format('YYYY-MM-DD')} title={added.format('YYYY-MM-DD')}>
          {added.format(formats[isThisYear ? 0 : 1])}
        </time>
      }
      open={{ label: t('wordBook.openWord', { word: name }), onClick: onOpen }}
      remove={{ label: t('wordBook.removeWord', { word: name }), title: removeText, onClick: onRemove }}
    />
  )
}
