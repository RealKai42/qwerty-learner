import { LoadingWordUI } from './LoadingWordUI'
import useGetWord from './hooks/useGetWord'
import { currentRowDetailAtom } from './store'
import type { groupedWordRecords } from './type'
import { ICON_BUTTON } from '@/components/ui/styles'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { recordErrorBookAction } from '@/utils'
import { useSetAtom } from 'jotai'
import type { FC } from 'react'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import IconTrash from '~icons/tabler/trash'

type IErrorRowProps = {
  record: groupedWordRecords
  onDelete: () => void
}

const ErrorRow: FC<IErrorRowProps> = ({ record, onDelete }) => {
  const { t } = useTranslation()
  const setCurrentRowDetail = useSetAtom(currentRowDetailAtom)
  const dictInfo = idDictionaryMap[record.dict]
  const { word, isLoading, hasError } = useGetWord(record.word, dictInfo)

  const onClick = useCallback(() => {
    setCurrentRowDetail(record)
    recordErrorBookAction('detail')
  }, [record, setCurrentRowDetail])

  return (
    <li className="flex items-center gap-1 rounded-md pr-1 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800">
      <button
        type="button"
        aria-label={t('errorBook.openDetail', { word: record.word })}
        className="flex min-w-0 flex-1 items-center gap-6 rounded-md px-2.5 py-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400"
        onClick={onClick}
      >
        <span className="w-1/4 shrink-0 break-words font-mono text-base text-gray-900 dark:text-gray-100">{record.word}</span>
        <span className="line-clamp-2 min-w-0 flex-1 text-sm text-gray-600 dark:text-gray-300">
          {word ? word.trans.join('；') : <LoadingWordUI isLoading={isLoading} hasError={hasError} />}
        </span>
        <span className="line-clamp-2 w-36 shrink-0 text-right text-sm text-gray-500 dark:text-gray-400 max-lg:w-24 max-md:hidden">
          {dictInfo && getDictionaryName(dictInfo)}
        </span>
        <span className="w-24 shrink-0 text-right text-sm tabular-nums text-gray-500 dark:text-gray-400">
          {t('errorBook.mistakeCount', { count: record.wrongCount })}
        </span>
      </button>
      <button
        type="button"
        aria-label={t('errorBook.deleteWord', { word: record.word })}
        title={t('errorBook.delete')}
        className={ICON_BUTTON}
        onClick={onDelete}
      >
        <IconTrash className="h-[18px] w-[18px]" />
      </button>
    </li>
  )
}

export default ErrorRow
