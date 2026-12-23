/* eslint-disable react/prop-types */
import { LoadingWordUI } from '../LoadingWordUI'
import useGetWord from '../hooks/useGetWord'
import { currentRowDetailAtom } from '../store'
import type { groupedWordRecords } from '../type'
import RowPagination from './RowPagination'
import type { WordPronunciationIconRef } from '@/components/WordPronunciationIcon'
import { WordPronunciationIcon } from '@/components/WordPronunciationIcon'
import { ICON_BUTTON } from '@/components/ui/styles'
import { useActionHotkey } from '@/hooks/useActionHotkey'
import Phonetic from '@/pages/Typing/components/WordPanel/components/Phonetic'
import { idDictionaryMap } from '@/resources/dictionary'
import { useSetAtom } from 'jotai'
import { useCallback, useMemo, useRef } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import IconX from '~icons/tabler/x'

type RowDetailProps = {
  currentRowDetail: groupedWordRecords
  allRecords: groupedWordRecords[]
}

const RowDetail: React.FC<RowDetailProps> = ({ currentRowDetail, allRecords }) => {
  const { t } = useTranslation()
  const setCurrentRowDetail = useSetAtom(currentRowDetailAtom)

  const dictInfo = idDictionaryMap[currentRowDetail.dict]
  const { word, isLoading, hasError } = useGetWord(currentRowDetail.word, dictInfo)
  const wordPronunciationIconRef = useRef<WordPronunciationIconRef>(null)

  const rowDetailData: RowDetailData = useMemo(() => {
    const time =
      currentRowDetail.records.length > 0
        ? currentRowDetail.records.reduce((acc, cur) => acc + cur.totalTime, 0) / currentRowDetail.records.length
        : 0
    const timeStr = (time / 1000).toFixed(2)
    const correctCount = currentRowDetail.records.length
    const wrongCount = currentRowDetail.wrongCount
    const sumCount = correctCount + wrongCount
    return { time: timeStr, sumCount, correctCount, wrongCount }
  }, [currentRowDetail.records, currentRowDetail.wrongCount])

  const onClose = useCallback(() => {
    setCurrentRowDetail(null)
  }, [setCurrentRowDetail])

  useHotkeys(
    'esc',
    (e) => {
      onClose()
      e.stopPropagation()
    },
    { preventDefault: true },
  )

  useActionHotkey('pronounce', () => wordPronunciationIconRef.current?.play())

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/25 dark:bg-black/50" onClick={onClose}></div>
      <section
        aria-label={t('errorBook.detail', { word: currentRowDetail.word })}
        className="relative flex max-h-full w-full max-w-xl select-text flex-col items-center overflow-y-auto rounded-xl bg-white px-8 pb-5 pt-12 shadow-2xl dark:bg-gray-800"
      >
        <button
          type="button"
          aria-label={t('common.close')}
          title={t('hotkeys.tooltip', { text: t('common.close'), key: 'Esc' })}
          className={`absolute right-3 top-3 ${ICON_BUTTON}`}
          onClick={onClose}
        >
          <IconX className="h-5 w-5" />
        </button>
        <p className="max-w-full break-words text-center font-mono text-4xl text-gray-900 dark:text-gray-100">{currentRowDetail.word}</p>
        <div className="mt-2 flex min-h-[2rem] items-center gap-1.5">
          {word ? (
            <>
              <Phonetic word={word} />
              <WordPronunciationIcon
                lang={dictInfo.language}
                word={word}
                label={t('common.playPronunciation')}
                className={ICON_BUTTON}
                iconClassName="h-[18px] w-[18px]"
                ref={wordPronunciationIconRef}
              />
            </>
          ) : (
            <LoadingWordUI isLoading={isLoading} hasError={hasError} />
          )}
        </div>
        {word && <p className="mt-2 text-center text-gray-700 dark:text-gray-200">{word.trans.join('；')}</p>}
        <dl className="mt-8 grid w-full grid-cols-4 border-t border-gray-200 pt-5 dark:border-gray-700">
          <Metric name={t('word.mistakes')} value={rowDetailData.wrongCount} />
          <Metric name={t('errorBook.correctCount')} value={rowDetailData.correctCount} />
          <Metric name={t('errorBook.practiceCount')} value={rowDetailData.sumCount} />
          <Metric name={t('errorBook.averageTime')} value={t('settings.advanced.seconds', { seconds: rowDetailData.time })} />
        </dl>
        <RowPagination className="mt-6" allRecords={allRecords} />
      </section>
    </div>
  )
}

function Metric({ name, value }: { name: string; value: number | string }) {
  return (
    <div className="flex flex-col-reverse items-center">
      <dt className="mt-0.5 text-[13px] text-gray-500 dark:text-gray-400">{name}</dt>
      <dd className="text-xl font-semibold tabular-nums text-gray-900 dark:text-gray-100">{value}</dd>
    </div>
  )
}

type RowDetailData = {
  time: string
  sumCount: number
  correctCount: number
  wrongCount: number
}

export default RowDetail
