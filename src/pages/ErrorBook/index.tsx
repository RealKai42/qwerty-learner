import DropdownExport from './DropdownExport'
import ErrorRow from './ErrorRow'
import type { ISortType } from './HeadWrongNumber'
import HeadWrongNumber from './HeadWrongNumber'
import Pagination, { ITEM_PER_PAGE } from './Pagination'
import RowDetail from './RowDetail'
import { currentRowDetailAtom } from './store'
import type { groupedWordRecords } from './type'
import { db, useDeleteWordRecord } from '@/utils/db'
import type { IWordRecord, WordRecord } from '@/utils/db/record'
import * as ScrollArea from '@radix-ui/react-scroll-area'
import { useAtomValue } from 'jotai'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useNavigate } from 'react-router-dom'
import IconX from '~icons/tabler/x'

const UNDO_DURATION = 6000

export function ErrorBook() {
  const [groupedRecords, setGroupedRecords] = useState<groupedWordRecords[]>()
  const [currentPage, setCurrentPage] = useState(1)
  const totalPages = Math.ceil((groupedRecords?.length ?? 0) / ITEM_PER_PAGE)
  const [sortType, setSortType] = useState<ISortType>('desc')
  const navigate = useNavigate()
  const currentRowDetail = useAtomValue(currentRowDetailAtom)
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
      <div className={`relative flex h-screen w-full flex-col items-center pb-4 ease-in ${currentRowDetail && 'blur-sm'}`}>
        <div className="mr-8 mt-4 flex w-auto items-center justify-center self-end">
          <h1 className="font-lighter mr-4 w-auto self-end text-gray-500 opacity-70">Tip: 点击错误单词查看详细信息 </h1>
          <button
            type="button"
            aria-label="返回练习"
            title="返回练习（Esc）"
            onClick={onBack}
            className="rounded text-gray-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            <IconX className="h-7 w-7" />
          </button>
        </div>

        <div className="flex w-full flex-1 select-text items-start justify-center overflow-hidden">
          <div className="flex h-full w-5/6 flex-col pt-10">
            <div className="flex w-full justify-between rounded-lg bg-white px-6 py-5 text-lg text-black shadow-lg dark:bg-gray-800 dark:text-white">
              <span className="basis-2/12">单词</span>
              <span className="basis-6/12">释义</span>
              <HeadWrongNumber className="basis-1/12" sortType={sortType} setSortType={setSort} />
              <span className="basis-1/12">词典</span>
              <DropdownExport renderRecords={sortedRecords} />
            </div>
            <ScrollArea.Root className="flex-1 overflow-y-auto pt-5">
              <ScrollArea.Viewport className="h-full  ">
                <div className="flex flex-col gap-3">
                  {renderRecords.map((record) => (
                    <ErrorRow key={`${record.dict}-${record.word}`} record={record} onDelete={() => handleDelete(record)} />
                  ))}
                </div>
              </ScrollArea.Viewport>
              <ScrollArea.Scrollbar className="flex touch-none select-none bg-transparent" orientation="vertical"></ScrollArea.Scrollbar>
            </ScrollArea.Root>
          </div>
        </div>
        {groupedRecords?.length === 0 && (
          <div className="absolute inset-0 -z-10 flex flex-col items-center justify-center gap-2 text-center">
            <p className="text-lg font-medium text-gray-700 dark:text-gray-200">还没有错词</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">练习时输错的单词会自动记录在这里。</p>
          </div>
        )}
        {totalPages > 1 && <Pagination className="pt-3" page={currentPage} setPage={setPage} totalPages={totalPages} />}
        <div role="status" className="pointer-events-none absolute inset-x-0 bottom-16 flex justify-center">
          {deleted && (
            <div className="pointer-events-auto flex max-w-md items-center gap-3 rounded-lg bg-gray-800 py-2 pl-4 pr-2 text-sm text-white shadow-lg dark:bg-gray-700">
              <span className="truncate">已删除「{deleted.group.word}」的练习记录</span>
              <button
                type="button"
                onClick={undoDelete}
                className="shrink-0 rounded-md px-2 py-1 font-medium text-indigo-300 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                撤销
              </button>
            </div>
          )}
        </div>
      </div>
      {currentRowDetail && <RowDetail currentRowDetail={currentRowDetail} allRecords={sortedRecords} />}
    </>
  )
}
