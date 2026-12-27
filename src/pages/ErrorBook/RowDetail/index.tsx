import { LoadingWordUI } from '../LoadingWordUI'
import useGetWord from '../hooks/useGetWord'
import { currentRowDetailAtom } from '../store'
import type { groupedWordRecords } from '../type'
import RowPagination from './RowPagination'
import type { WordPronunciationIconRef } from '@/components/WordPronunciationIcon'
import { WordPronunciationIcon } from '@/components/WordPronunciationIcon'
import { SheetBody, SheetHeader } from '@/components/phone/Sheet'
import SheetFrame from '@/components/phone/SheetFrame'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { ICON_BUTTON } from '@/components/ui/styles'
import { useActionHotkey } from '@/hooks/useActionHotkey'
import { useIsPhone } from '@/hooks/useIsPhone'
import { StudyNotesCard, useDictExample, useDictNote } from '@/pages/Typing/components/WordPanel/components/Example'
import Phonetic from '@/pages/Typing/components/WordPanel/components/Phonetic'
import { idDictionaryMap } from '@/resources/dictionary'
import { db } from '@/utils/db'
import { getAllNames, getCurrentName } from '@/utils/renamedWords'
import { useSetAtom } from 'jotai'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

type RowDetailProps = {
  currentRowDetail: groupedWordRecords | null
  allRecords: groupedWordRecords[]
}

/** The records of one word, over the list. */
export default function RowDetail({ currentRowDetail, allRecords }: RowDetailProps) {
  const { t } = useTranslation()
  const setCurrentRowDetail = useSetAtom(currentRowDetailAtom)
  const openerRef = useRef<Element | null>(null)
  const isPhone = useIsPhone()
  const close = () => setCurrentRowDetail(null)
  // The content stays while the dialog fades out.
  const shownRef = useRef(currentRowDetail)
  if (currentRowDetail) shownRef.current = currentRowDetail
  const shown = shownRef.current

  if (isPhone)
    return (
      <SheetFrame isOpen={!!currentRowDetail} onClose={close}>
        {shown && (
          <>
            <SheetHeader title={shown.word} titleClassName="select-text py-1.5 font-mono text-[26px] leading-8" onClose={close} />
            <SheetBody>
              <Details currentRowDetail={shown} allRecords={allRecords} />
            </SheetBody>
          </>
        )}
      </SheetFrame>
    )

  return (
    <Dialog open={!!currentRowDetail} onOpenChange={(isOpen) => !isOpen && close()}>
      <DialogContent
        aria-describedby={undefined}
        className="flex max-h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] max-w-xl select-text flex-col items-center gap-0 overflow-y-auto !rounded-xl px-8 pb-5 pt-12"
        onOpenAutoFocus={() => (openerRef.current = document.activeElement)}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          if (openerRef.current instanceof HTMLElement) openerRef.current.focus({ preventScroll: true })
        }}
      >
        <DialogTitle className="sr-only">{shown && t('errorBook.detail', { word: shown.word })}</DialogTitle>
        {shown && <Details currentRowDetail={shown} allRecords={allRecords} />}
      </DialogContent>
    </Dialog>
  )
}

type DetailsProps = RowDetailProps & { currentRowDetail: groupedWordRecords }

function Details({ currentRowDetail, allRecords }: DetailsProps) {
  const { t } = useTranslation()

  const dictInfo = idDictionaryMap[currentRowDetail.dict]
  const { word, isLoading, hasError } = useGetWord(currentRowDetail.word, dictInfo)
  const { example } = useDictExample(dictInfo?.id, word?.name, word?.notation)
  const { note } = useDictNote(dictInfo?.id, word?.name, word?.notation, Boolean(word))
  const wordPronunciationIconRef = useRef<WordPronunciationIconRef>(null)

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

  const isPhone = useIsPhone()
  useActionHotkey('pronounce', () => wordPronunciationIconRef.current?.play(), undefined, true)

  return (
    <>
      {!isPhone && (
        <p className="max-w-full break-words text-center font-mono text-4xl text-gray-900 dark:text-gray-100">{currentRowDetail.word}</p>
      )}
      <div className="mt-2 flex min-h-[2rem] items-center gap-1.5 phone:mt-0">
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
      {word && (
        <p className="mt-2 text-center text-gray-700 phone:mt-1 phone:select-text phone:text-left dark:text-gray-200">
          {word.trans.join('；')}
        </p>
      )}
      {word && (example || note) && <StudyNotesCard example={example} note={note} word={word.name} />}
      <dl className="mt-8 grid w-full grid-cols-3 border-t border-gray-200 pt-5 phone:mt-5 dark:border-gray-700">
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
      <dt className="mt-0.5 text-[13px] text-gray-500 dark:text-gray-400">{name}</dt>
      <dd className="text-xl font-semibold tabular-nums text-gray-900 dark:text-gray-100">{value}</dd>
    </div>
  )
}

type RowDetailData = {
  time: string
  wrongCount: number
}
