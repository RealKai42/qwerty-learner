import DropdownExport from './DropdownExport'
import ErrorRow from './ErrorRow'
import Pagination, { ITEM_PER_PAGE } from './Pagination'
import RowDetail from './RowDetail'
import { useRememberedWords } from './hooks/useRememberedWords'
import { loadPracticeWords } from './loadPracticeWords'
import { currentRowDetailAtom } from './store'
import type { groupedWordRecords } from './type'
import BackToDictionaryButton from '@/components/BackToDictionaryButton'
import LanguageTabs from '@/components/LanguageTabs'
import PageFrame, { EmptyMessage } from '@/components/PageFrame'
import PracticeListButtons from '@/components/PracticeListButtons'
import ToastRow from '@/components/ToastRow'
import UndoToast from '@/components/UndoToast'
import SelectBox from '@/components/ui/select-box'
import { useBackToPractice } from '@/hooks/useBackToPractice'
import { useIsOpenRef } from '@/hooks/useIsOpenRef'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import { useListPractice } from '@/hooks/useListPractice'
import { usePageMemory, useScrollMemory } from '@/hooks/usePageMemory'
import { idDictionaryMap } from '@/resources/dictionary'
import { currentDictInfoAtom } from '@/store'
import { showNotice } from '@/store/noticeAtom'
import { ERROR_BOOK_ID } from '@/store/wordBookAtom'
import type { LanguageType } from '@/typings'
import { db, subscribeToLateMistakes, useDeleteMistakes } from '@/utils/db'
import type { IWordRecord, WordRecord } from '@/utils/db/record'
import { getCurrentName } from '@/utils/renamedWords'
import { getScheduleKey } from '@/utils/review/schedule'
import { useAtom, useAtomValue } from 'jotai'
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

type ISortType = 'asc' | 'desc' | 'none'

const SORT_TYPES: ISortType[] = ['desc', 'asc', 'none']

const UNDO_DURATION = 6000

// A dictionary that was removed has no language any more. Its mistakes stay with the English ones.
const getLanguage = ({ dict }: groupedWordRecords): LanguageType => idDictionaryMap[dict]?.language ?? 'en'

export default function ErrorBook() {
  const { t } = useTranslation()
  /** `null` when they can't be read. */
  const [groupedRecords, setGroupedRecords] = useState<groupedWordRecords[] | null>()

  // As in the word book, each language is a list of its own, because typing rules belong to a language.
  const currentLanguage = useAtomValue(currentDictInfoAtom).language
  const [selectedLanguage, setSelectedLanguage] = usePageMemory<LanguageType | undefined>('error-book/language', undefined)
  const languages = useMemo(() => Array.from(new Set(groupedRecords?.map(getLanguage))), [groupedRecords])
  const language = [selectedLanguage, currentLanguage].find((item) => item && languages.includes(item)) ?? languages[0]
  const languageRecords = useMemo(
    () => groupedRecords?.filter((group) => getLanguage(group) === language) ?? [],
    [groupedRecords, language],
  )

  const { words: rememberedWords, load: loadRemembered, apply: applyRemembered, listRef, listProps } = useRememberedWords()
  const isRemembered = useCallback(
    (group: groupedWordRecords) => rememberedWords.has(getScheduleKey(getLanguage(group), group.word)),
    [rememberedWords],
  )

  const [currentPage, setCurrentPage] = usePageMemory('error-book/page', 1)
  const totalPages = Math.ceil(languageRecords.length / ITEM_PER_PAGE)
  const [sortType, setSortType] = usePageMemory<ISortType>('error-book/sort', 'desc')
  const [currentRowDetail, setCurrentRowDetail] = useAtom(currentRowDetailAtom)
  // Going back in the browser leaves the page with its details. They must not be open on the next visit.
  useEffect(() => () => setCurrentRowDetail(null), [setCurrentRowDetail])
  const { deleteMistakes, restoreWordRecords } = useDeleteMistakes()
  const [deleted, setDeleted] = useState<{ group: groupedWordRecords; records: IWordRecord[] }>()

  const onBack = useBackToPractice()

  useLeaveOnEscape(onBack)

  useEffect(() => {
    if (!deleted) return
    const timer = window.setTimeout(() => setDeleted(undefined), UNDO_DURATION)
    return () => window.clearTimeout(timer)
  }, [deleted])

  const setPage = useCallback(
    (page: number) => {
      if (page < 1 || page > totalPages) return
      applyRemembered()
      setCurrentPage(page)
    },
    [applyRemembered, setCurrentPage, totalPages],
  )

  const setSort = useCallback(
    (sortType: ISortType) => {
      setSortType(sortType)
      setPage(1)
    },
    [setPage, setSortType],
  )

  const sortedRecords = useMemo(() => {
    const direction = { asc: 1, desc: -1, none: 0 }[sortType]
    return [...languageRecords].sort(
      (a, b) => Number(isRemembered(a)) - Number(isRemembered(b)) || direction * (a.wrongCount - b.wrongCount),
    )
  }, [isRemembered, languageRecords, sortType])

  const renderRecords = useMemo(() => {
    const start = (currentPage - 1) * ITEM_PER_PAGE
    const end = start + ITEM_PER_PAGE
    return sortedRecords.slice(start, end)
  }, [currentPage, sortedRecords])

  useEffect(() => {
    // The records are still being read.
    if (!groupedRecords) return
    if (totalPages === 0) {
      setCurrentPage(1)
      return
    }
    if (currentPage > totalPages) {
      setCurrentPage(totalPages)
    }
  }, [currentPage, groupedRecords, setCurrentPage, totalPages])

  const scrollRef = useScrollMemory<HTMLUListElement>('error-book', `${language}-${sortType}-${currentPage}`)

  const setList = useCallback(
    (element: HTMLUListElement | null) => {
      listRef.current = element
      scrollRef(element)
    },
    [listRef, scrollRef],
  )

  const loadRecords = useCallback(() => {
    db.wordRecords
      .where('wrongCount')
      .above(0)
      .toArray()
      .then(async (records) => {
        const groupsByKey = new Map<string, groupedWordRecords>()

        records.forEach((record) => {
          const word = getCurrentName(record.dict, record.word)
          const key = JSON.stringify([word, record.dict])
          let group = groupsByKey.get(key)
          if (!group) {
            group = { word, dict: record.dict, records: [], wrongCount: 0 }
            groupsByKey.set(key, group)
          }
          group.records.push(record as WordRecord)
        })

        const groups = Array.from(groupsByKey.values())
        groups.forEach((group) => {
          group.wrongCount = group.records.reduce((acc, cur) => {
            acc += cur.wrongCount
            return acc
          }, 0)
        })

        await loadRemembered()
        setGroupedRecords(groups)
      })
      .catch((error) => {
        console.error('读取错题本时出错：', error)
        setGroupedRecords((old) => old ?? null)
      })
  }, [loadRemembered])

  useEffect(() => {
    loadRecords()
    return subscribeToLateMistakes(loadRecords)
  }, [loadRecords])

  const handleDelete = async (group: groupedWordRecords) => {
    const { word, dict } = group
    const records = await deleteMistakes(word, dict)
    if (records.length === 0) return

    setGroupedRecords((prev) => prev?.filter((record) => record.word !== word || record.dict !== dict))
    setDeleted({ group, records })
  }

  const undoDelete = async () => {
    if (!deleted) return
    try {
      await restoreWordRecords(deleted.records)
    } catch (error) {
      console.error('恢复错题时出错：', error)
      showNotice(t('wordBook.saveFailed'))
      return
    }
    loadRecords()
    setDeleted(undefined)
  }

  const { start, previous, goBack } = useListPractice()
  const canPractice = sortedRecords.some(({ dict }) => idDictionaryMap[dict])
  const [isPreparing, setIsPreparing] = useState(false)
  const isOpenRef = useIsOpenRef()

  const startPractice = async () => {
    setIsPreparing(true)
    try {
      const words = await loadPracticeWords(sortedRecords, { withHomophones: true })
      if (!isOpenRef.current) return
      if (words.length > 0) start(ERROR_BOOK_ID, words)
      else showNotice(t('errorBook.nothingToPractice'))
    } catch (error) {
      console.error('Failed to start the practice:', error)
      if (isOpenRef.current) showNotice(t('errorBook.practiceFailed'))
    } finally {
      setIsPreparing(false)
    }
  }

  return (
    <>
      <PageFrame
        title={t('header.errorBook')}
        meta={languageRecords.length > 0 ? t('wordBook.count', { count: languageRecords.length }) : undefined}
        actions={
          <>
            {previous && <BackToDictionaryButton name={previous.name} onClick={goBack} />}
            {languageRecords.length > 0 && (
              <div className="phone:relative phone:flex phone:h-11 phone:items-center">
                <SelectBox
                  label={t('errorBook.sort.label')}
                  className="w-40"
                  value={sortType}
                  options={SORT_TYPES.map((value) => ({ value, name: t(`errorBook.sort.${value}`) }))}
                  onChange={setSort}
                />
              </div>
            )}
          </>
        }
        sideAction={languageRecords.length > 0 && <DropdownExport renderRecords={sortedRecords} />}
        mainAction={
          languageRecords.length > 0 && (
            <PracticeListButtons listId={ERROR_BOOK_ID} isPreparing={isPreparing} disabled={!canPractice} onStart={startPractice} />
          )
        }
        onClose={onBack}
      >
        <LanguageTabs
          languages={languages}
          value={language}
          onChange={(item) => {
            applyRemembered()
            setSelectedLanguage(item)
            setCurrentPage(1)
          }}
        />
        {groupedRecords === null && <EmptyMessage title={t('errorBook.unavailable')} detail={t('wordBook.unavailableDetail')} />}
        {groupedRecords?.length === 0 && (
          <EmptyMessage title={t('errorBook.empty')} detail={t('errorBook.emptyDetail')} onPractice={onBack} art="errors" />
        )}
        {renderRecords.length > 0 && (
          // The key returns to the top when the page changes.
          <ul
            key={`${language}-${sortType}-${currentPage}`}
            ref={setList}
            {...listProps}
            tabIndex={-1}
            className="customized-scrollbar -mx-2.5 mt-5 flex-1 overflow-y-auto scroll-fade pb-6 outline-hidden select-text phone:-mx-column phone:mt-0 phone:overscroll-contain phone:px-column"
          >
            {renderRecords.map((record, index) => (
              <Fragment key={`${record.dict}-${record.word}`}>
                {isRemembered(record) && (index === 0 || !isRemembered(renderRecords[index - 1])) && (
                  // Not one of the words.
                  <li role="presentation" className="px-2.5 pt-6 pb-2 text-[13px] text-muted-foreground first:pt-2 phone:px-0">
                    {t('errorBook.remembered')}
                  </li>
                )}
                <ErrorRow record={record} onDelete={() => handleDelete(record)} />
              </Fragment>
            ))}
          </ul>
        )}
        <ToastRow>{deleted && <UndoToast text={t('errorBook.deleted', { word: deleted.group.word })} onUndo={undoDelete} />}</ToastRow>
        {totalPages > 1 && <Pagination className="pt-2" page={currentPage} setPage={setPage} totalPages={totalPages} />}
      </PageFrame>
      <RowDetail currentRowDetail={currentRowDetail} allRecords={sortedRecords} />
    </>
  )
}
