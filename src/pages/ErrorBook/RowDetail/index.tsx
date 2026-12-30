import { LoadingWordUI } from '../LoadingWordUI'
import useGetWord from '../hooks/useGetWord'
import { currentRowDetailAtom } from '../store'
import type { groupedWordRecords } from '../type'
import RowPagination from './RowPagination'
import { WordDetail, WordDialog } from '@/components/WordDetail'
import WrittenWord from '@/components/WrittenWord'
import { idDictionaryMap } from '@/resources/dictionary'
import { db } from '@/utils/db'
import { getAllNames, getCurrentName } from '@/utils/renamedWords'
import { useSetAtom } from 'jotai'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

type RowDetailProps = {
  currentRowDetail: groupedWordRecords | null
  allRecords: groupedWordRecords[]
}

/** The records of one word, over the list. */
export default function RowDetail({ currentRowDetail, allRecords }: RowDetailProps) {
  const { t } = useTranslation()
  const setCurrentRowDetail = useSetAtom(currentRowDetailAtom)

  return (
    <WordDialog
      item={currentRowDetail}
      getName={(shown) => <Name record={shown} />}
      getLabel={({ word }) => t('errorBook.detail', { word })}
      onClose={() => setCurrentRowDetail(null)}
    >
      {(shown) => <Details currentRowDetail={shown} allRecords={allRecords} />}
    </WordDialog>
  )
}

function Name({ record }: { record: groupedWordRecords }) {
  const dictInfo = idDictionaryMap[record.dict]
  const { notation } = useGetWord(record.word, dictInfo)
  return (
    <WrittenWord
      name={record.word}
      notation={notation}
      language={dictInfo?.language ?? 'en'}
      isStacked
      typedClassName="text-base leading-6"
    />
  )
}

type DetailsProps = RowDetailProps & { currentRowDetail: groupedWordRecords }

function Details({ currentRowDetail, allRecords }: DetailsProps) {
  const { t } = useTranslation()

  const dictInfo = idDictionaryMap[currentRowDetail.dict]
  const { word, isLoading, hasError, isRemoved } = useGetWord(currentRowDetail.word, dictInfo)

  const rowDetailData: RowDetailData = useMemo(() => {
    const time =
      currentRowDetail.records.length > 0
        ? currentRowDetail.records.reduce((acc, cur) => acc + cur.totalTime, 0) / currentRowDetail.records.length
        : 0
    const timeStr = (time / 1000).toFixed(2)
    return { time: timeStr, wrongCount: currentRowDetail.wrongCount }
  }, [currentRowDetail.records, currentRowDetail.wrongCount])

  // Each record is one time through the word. The list only has the times with a mistake, so the others are counted here.
  const [practice, setPractice] = useState<{ key: groupedWordRecords; count: number }>()
  useEffect(() => {
    let isCurrent = true
    const { word, dict } = currentRowDetail
    db.wordRecords
      .where('word')
      .anyOf(getAllNames(word))
      .filter((record) => record.dict === dict && getCurrentName(dict, record.word) === word)
      .count()
      .then((count) => isCurrent && setPractice({ key: currentRowDetail, count }))
      // Without the database, the times with a mistake are all that is known.
      .catch(() => isCurrent && setPractice({ key: currentRowDetail, count: currentRowDetail.records.length }))
    return () => {
      isCurrent = false
    }
  }, [currentRowDetail])
  const practiceCount = practice?.key === currentRowDetail ? practice.count : undefined

  return (
    <>
      <WordDetail
        word={word}
        dictId={dictInfo?.id}
        language={dictInfo?.language ?? 'en'}
        fallback={<LoadingWordUI isLoading={isLoading} hasError={hasError} isRemoved={isRemoved} />}
      />
      <dl className="mt-8 grid w-full grid-cols-3 border-t border-border pt-5 phone:mt-5">
        <Metric name={t('word.mistakes')} value={rowDetailData.wrongCount} />
        <Metric name={t('errorBook.practiceCount')} value={practiceCount ?? '–'} />
        <Metric name={t('errorBook.averageTime')} value={t('settings.advanced.seconds', { seconds: rowDetailData.time })} />
      </dl>
      <RowPagination className="mt-6 phone:mt-3 phone:justify-center" allRecords={allRecords} />
    </>
  )
}

function Metric({ name, value }: { name: string; value: number | string }) {
  return (
    <div className="flex flex-col-reverse items-center">
      <dt className="mt-0.5 text-[13px] text-muted-foreground">{name}</dt>
      <dd className="text-xl font-semibold text-foreground tabular-nums">{value}</dd>
    </div>
  )
}

type RowDetailData = {
  time: string
  wrongCount: number
}
