import { LoadingWordUI } from './LoadingWordUI'
import useGetWord from './hooks/useGetWord'
import { currentRowDetailAtom } from './store'
import type { groupedWordRecords } from './type'
import BookRow from '@/components/BookRow'
import { getPronunciationText } from '@/components/WordPronunciationIcon'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { recordErrorBookAction } from '@/utils'
import { getPlainWord } from '@/utils/writtenWord'
import { useSetAtom } from 'jotai'
import type { FC } from 'react'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

type IErrorRowProps = {
  record: groupedWordRecords
  onDelete: () => void
}

const ErrorRow: FC<IErrorRowProps> = ({ record, onDelete }) => {
  const { t } = useTranslation()
  const setCurrentRowDetail = useSetAtom(currentRowDetailAtom)
  const dictInfo = idDictionaryMap[record.dict]
  const { word, notation, isLoading, hasError, isRemoved } = useGetWord(record.word, dictInfo)
  const language = dictInfo?.language ?? 'en'

  const name = getPlainWord({ name: record.word, notation }, language)

  const onClick = useCallback(() => {
    setCurrentRowDetail(record)
    recordErrorBookAction('detail')
  }, [record, setCurrentRowDetail])

  return (
    <BookRow
      word={record.word}
      notation={notation}
      sound={{
        text: word ? getPronunciationText(word, language) : record.word,
        language,
        accent: dictInfo?.accent,
        notation: word?.notation,
      }}
      meaning={word ? word.trans.join('；') : <LoadingWordUI isLoading={isLoading} hasError={hasError} isRemoved={isRemoved} />}
      note={dictInfo ? getDictionaryName(dictInfo) : record.dict}
      value={t('errorBook.mistakeCount', { count: record.wrongCount })}
      open={{ label: t('errorBook.openDetail', { word: name }), onClick }}
      remove={{ label: t('errorBook.deleteWord', { word: name }), title: t('errorBook.delete'), onClick: onDelete }}
    />
  )
}

export default ErrorRow
