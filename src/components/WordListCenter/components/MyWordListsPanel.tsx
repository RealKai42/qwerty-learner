import { useQuickPronunciation } from '../hooks/useQuickPronunciation'
import WordListRow from './WordListRow'
import { VolumeIcon } from '@/components/WordPronunciationIcon/VolumeIcon'
import { Button } from '@/components/ui/button'
import type { Word } from '@/typings'
import type { IWordListItem } from '@/utils/db/word-list'
import {
  createWordList,
  deleteWordList,
  removeWordFromWordList,
  renameWordList,
  useWordListCounts,
  useWordListItems,
  useWordLists,
} from '@/utils/db/word-list'
import classNames from 'classnames'
import { Pencil, Play, Plus, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'

const fallbackWord = (item: IWordListItem): Word => item.data ?? { name: item.word, trans: [], usphone: '', ukphone: '' }

const inputClass =
  'h-9 min-w-0 rounded-lg border border-gray-200 bg-white px-2 text-sm outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100'

/**
 * 我的词单：管理自建词单，并可以直接用词单进入练习（复用错题复习的模式）。
 */
export default function MyWordListsPanel({ onPractice }: { onPractice: (items: IWordListItem[]) => void }) {
  const lists = useWordLists()
  const counts = useWordListCounts()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const items = useWordListItems(selectedId ?? undefined)
  const playWord = useQuickPronunciation()

  const [draftName, setDraftName] = useState('')
  const [renameDraft, setRenameDraft] = useState('')
  const [isRenaming, setIsRenaming] = useState(false)

  useEffect(() => {
    if (lists.length === 0) {
      setSelectedId(null)
      return
    }
    if (selectedId === null || !lists.some((list) => list.id === selectedId)) {
      setSelectedId(lists[0].id ?? null)
    }
  }, [lists, selectedId])

  useEffect(() => {
    setIsRenaming(false)
  }, [selectedId])

  const selectedList = lists.find((list) => list.id === selectedId)
  const selectedListId = selectedList?.id

  const handleCreate = async () => {
    const listId = await createWordList(draftName)
    setDraftName('')
    setSelectedId(listId)
  }

  const handleRename = async () => {
    if (selectedListId === undefined) return
    await renameWordList(selectedListId, renameDraft)
    setIsRenaming(false)
  }

  const handleDelete = async () => {
    if (selectedListId === undefined || !selectedList) return
    if (!window.confirm(`确定删除词单「${selectedList.name}」吗？该操作不可撤销。`)) return
    await deleteWordList(selectedListId)
    setSelectedId(null)
  }

  const handleRemoveItem = async (wordName: string) => {
    if (selectedListId === undefined) return
    await removeWordFromWordList(selectedListId, wordName)
  }

  return (
    <div className="flex h-full min-h-0">
      <div className="flex w-56 shrink-0 flex-col border-r border-neutral-100 dark:border-neutral-700">
        <div className="customized-scrollbar min-h-0 flex-1 overflow-y-auto p-2">
          {lists.length === 0 && <p className="px-3 py-4 text-xs text-gray-400">还没有词单，在下面新建一个吧</p>}
          {lists.map((list) => {
            const listId = list.id ?? -1
            return (
              <button
                key={listId}
                type="button"
                onClick={() => setSelectedId(listId)}
                className={classNames(
                  'mb-1 flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors',
                  listId === selectedId
                    ? 'bg-indigo-50 text-indigo-600 dark:bg-gray-700 dark:text-indigo-300'
                    : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700',
                )}
              >
                <span className="truncate">{list.name}</span>
                <span className="shrink-0 text-xs text-gray-400">{counts[listId] ?? 0}</span>
              </button>
            )
          })}
        </div>

        <form
          className="flex shrink-0 items-center gap-1 border-t border-neutral-100 p-2 dark:border-neutral-700"
          onSubmit={(event) => {
            event.preventDefault()
            void handleCreate()
          }}
        >
          <input
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
            placeholder="新建词单"
            className={`${inputClass} flex-1`}
          />
          <button
            type="submit"
            title="新建词单"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-400 text-white hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
          </button>
        </form>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        {!selectedList ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-gray-400">
            <span>选择或新建一个词单</span>
            <span className="text-xs text-gray-300 dark:text-gray-500">词单可以从「词库单词」和「生词本」里收藏单词</span>
          </div>
        ) : (
          <>
            <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-neutral-100 px-5 py-3 dark:border-neutral-700">
              {isRenaming ? (
                <input
                  value={renameDraft}
                  onChange={(event) => setRenameDraft(event.target.value)}
                  autoFocus
                  onBlur={() => void handleRename()}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void handleRename()
                    if (event.key === 'Escape') setIsRenaming(false)
                  }}
                  className={`${inputClass} w-48`}
                />
              ) : (
                <span className="max-w-[20rem] truncate text-base font-medium text-gray-700 dark:text-gray-200">{selectedList.name}</span>
              )}
              <span className="text-xs text-gray-400">{items.length} 词</span>
              <div className="ml-auto flex items-center gap-2">
                <Button size="sm" disabled={items.length === 0} onClick={() => onPractice(items)}>
                  <Play className="mr-1 h-4 w-4" />
                  练习这个词单
                </Button>
                <button
                  type="button"
                  title="重命名词单"
                  className="rounded p-1.5 text-gray-400 hover:bg-indigo-100 hover:text-indigo-500 dark:hover:bg-gray-600"
                  onClick={() => {
                    setRenameDraft(selectedList.name)
                    setIsRenaming(true)
                  }}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="删除词单"
                  className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-gray-600"
                  onClick={() => void handleDelete()}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="customized-scrollbar min-h-0 flex-1 overflow-y-auto px-3 py-3">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-1 text-sm text-gray-400">
                  <span>词单还是空的</span>
                  <span className="text-xs text-gray-300 dark:text-gray-500">去「词库单词」或「生词本」里点 + 收藏单词</span>
                </div>
              ) : (
                items.map((item, index) => (
                  <WordListRow
                    key={item.id ?? `${item.word}-${index}`}
                    word={fallbackWord(item)}
                    actions={
                      <>
                        <button
                          type="button"
                          className="rounded p-1 text-gray-400 transition-colors hover:bg-indigo-100 hover:text-indigo-500 focus:outline-none dark:hover:bg-gray-600"
                          title="播放发音"
                          onClick={() => playWord(fallbackWord(item).name)}
                        >
                          <VolumeIcon className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          className="rounded p-1 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500 focus:outline-none dark:hover:bg-gray-600"
                          title="移出词单"
                          onClick={() => void handleRemoveItem(item.word)}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </>
                    }
                  />
                ))
              )}
            </div>

            <div className="shrink-0 border-t border-neutral-100 px-5 py-2 text-xs text-gray-300 dark:border-neutral-700 dark:text-gray-500">
              练习词单会以复习模式进行，进度保存在本地，完成后可在结果页返回词库
            </div>
          </>
        )}
      </div>
    </div>
  )
}
