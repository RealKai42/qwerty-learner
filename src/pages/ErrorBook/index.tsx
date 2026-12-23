import DropdownExport from './DropdownExport'
import ErrorRow from './ErrorRow'
import Pagination, { ITEM_PER_PAGE } from './Pagination'
import RowDetail from './RowDetail'
import { currentRowDetailAtom } from './store'
import type { groupedWordRecords } from './type'
import PageFrame, { EmptyMessage } from '@/components/PageFrame'
import UndoToast from '@/components/UndoToast'
import SelectBox from '@/components/ui/select-box'
import { db, useDeleteWordRecord } from '@/utils/db'
import type { IWordRecord, WordRecord } from '@/utils/db/record'
import { useAtom } from 'jotai'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

type ISortType = 'asc' | 'desc' | 'none'

const SORT_TYPES: ISortType[] = ['desc', 'asc', 'none']

const UNDO_DURATION = 6000

export function ErrorBook() {
  const { t } = useTranslation()
  const [groupedRecords, setGroupedRecords] = useState<groupedWordRecords[]>()
  const [currentPage, setCurrentPage] = useState(1)
  const totalPages = Math.ceil((groupedRecords?.length ?? 0) / ITEM_PER_PAGE)
  const [sortType, setSortType] = useState<ISortType>('desc')
  const navigate = useNavigate()
  const [currentRowDetail, setCurrentRowDetail] = useAtom(currentRowDetailAtom)
  // Going back in the browser leaves the page with its details. They must not be open on the next visit.
  useEffect(() => () => setCurrentRowDetail(null), [setCurrentRowDetail])
  const { deleteWordRecord, restoreWordRecords } = useDeleteWordRecord()
  const [deleted, setDeleted] = useState<{ group: groupedWordRecords; records: IWordRecord[] }>()

  const onBack = useCallback(() => {
    navigate('/')
  }, [navigate])

  useHotkeys('esc', (event) => {
    // The export menu and the word details close themselves on the same key.
    if (event.defaultPrevented || currentRowDetail) return
    onBack()
  })

  useEffect(() => {
    if (!deleted) return
    const timer = window.setTimeout(() => setDeleted(undefined), UNDO_DURATION)
    return () => window.clearTimeout(timer)
  }, [deleted])

  const setPage = useCallback(
    (page: number) => {
      if (page < 1 || page > totalPages) return
      setCurrentPage(page)
    },
    [totalPages],
  )

  const setSort = useCallback(
    (sortType: ISortType) => {
      setSortType(sortType)
      setPage(1)
    },
    [setPage],
  )

  const sortedRecords = useMemo(() => {
    if (!groupedRecords) return []
    if (sortType === 'none') return groupedRecords
    return [...groupedRecords].sort((a, b) => {
      if (sortType === 'asc') {
        return a.wrongCount - b.wrongCount
      } else {
        return b.wrongCount - a.wrongCount
      }
    })
  }, [groupedRecords, sortType])

  const renderRecords = useMemo(() => {
    const start = (currentPage - 1) * ITEM_PER_PAGE
    const end = start + ITEM_PER_PAGE
    return sortedRecords.slice(start, end)
  }, [currentPage, sortedRecords])

  useEffect(() => {
    if (totalPages === 0) {
      setCurrentPage(1)
      return
    }
    if (currentPage > totalPages) {
      setCurrentPage(totalPages)
    }
  }, [currentPage, totalPages])

  useEffect(() => {
    db.wordRecords
      .where('wrongCount')
      .above(0)
      .toArray()
      .then((records) => {
        const groups: groupedWordRecords[] = []

        records.forEach((record) => {
          let group = groups.find((g) => g.word === record.word && g.dict === record.dict)
          if (!group) {
            group = { word: record.word, dict: record.dict, records: [], wrongCount: 0 }
            groups.push(group)
          }
          group.records.push(record as WordRecord)
        })

        groups.forEach((group) => {
          group.wrongCount = group.records.reduce((acc, cur) => {
            acc += cur.wrongCount
            return acc
          }, 0)
        })

        setGroupedRecords(groups)
      })
  }, [])

  const handleDelete = async (group: groupedWordRecords) => {
    const { word, dict } = group
    // Deleting also removes the attempts without a mistake, which the group does not hold.
    const records = await db.wordRecords.where({ word, dict }).toArray()
    const deletedCount = await deleteWordRecord(word, dict)
    if (!deletedCount) return

    setGroupedRecords((prev) => prev?.filter((record) => record !== group))
    setDeleted({ group, records })
  }

  const undoDelete = async () => {
    if (!deleted) return
    await restoreWordRecords(deleted.records)
    setGroupedRecords((prev) => [...(prev ?? []), deleted.group])
    setDeleted(undefined)
  }

  return (
    <>
      <PageFrame
        title={t('header.errorBook')}
        meta={groupedRecords?.length ? t('wordBook.count', { count: groupedRecords.length }) : undefined}
        actions={
          groupedRecords?.length ? (
            <>
              <SelectBox
                label={t('errorBook.sort.label')}
                className="w-40"
                value={sortType}
                options={SORT_TYPES.map((value) => ({ value, name: t(`errorBook.sort.${value}`) }))}
                onChange={setSort}
              />
              <DropdownExport renderRecords={sortedRecords} />
            </>
          ) : undefined
        }
        onClose={onBack}
      >
        {groupedRecords?.length === 0 && <EmptyMessage title={t('errorBook.empty')} detail={t('errorBook.emptyDetail')} />}
        {renderRecords.length > 0 && (
          // The key returns to the top when the page changes.
          <ul
            key={`${sortType}-${currentPage}`}
            className="customized-scrollbar -mx-2.5 mt-5 flex-1 select-text divide-y divide-gray-200 overflow-y-auto border-t border-gray-200 dark:divide-gray-800 dark:border-gray-800"
          >
            {renderRecords.map((record) => (
              <ErrorRow key={`${record.dict}-${record.word}`} record={record} onDelete={() => handleDelete(record)} />
            ))}
          </ul>
        )}
        {totalPages > 1 && <Pagination className="pt-2" page={currentPage} setPage={setPage} totalPages={totalPages} />}
        <div role="status" className="pointer-events-none absolute inset-x-0 bottom-16 flex justify-center">
          {deleted && <UndoToast text={t('errorBook.deleted', { word: deleted.group.word })} onUndo={undoDelete} />}
        </div>
      </PageFrame>
      {currentRowDetail && <RowDetail currentRowDetail={currentRowDetail} allRecords={sortedRecords} />}
    </>
  )
}
