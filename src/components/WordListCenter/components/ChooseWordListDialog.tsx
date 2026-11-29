import type { Word } from '@/typings'
import {
  addWordToWordList,
  createWordList,
  removeWordFromWordList,
  useWordListCounts,
  useWordListIdsContaining,
  useWordLists,
} from '@/utils/db/word-list'
import classNames from 'classnames'
import { Check, Plus, X } from 'lucide-react'
import { useState } from 'react'

type ChooseWordListDialogProps = {
  /** 为 null 时表示关闭 */
  word: Word | null
  dict: string
  onClose: () => void
}

/**
 * 「加入词单」浮层：列出所有自建词单，点击即可加入 / 移出，也可以现场新建。
 */
export default function ChooseWordListDialog({ word, dict, onClose }: ChooseWordListDialogProps) {
  const lists = useWordLists()
  const counts = useWordListCounts()
  const joinedIds = useWordListIdsContaining(word?.name)
  const [draftName, setDraftName] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const toggleList = async (listId: number) => {
    if (!word) return
    try {
      if (joinedIds.includes(listId)) {
        await removeWordFromWordList(listId, word.name)
      } else {
        await addWordToWordList(listId, word, dict)
      }
    } catch (error) {
      console.error(error)
    }
  }

  const handleCreate = async () => {
    if (!word || isSubmitting) return
    setIsSubmitting(true)
    try {
      const listId = await createWordList(draftName)
      await addWordToWordList(listId, word, dict)
      setDraftName('')
    } catch (error) {
      console.error(error)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!word) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black bg-opacity-40" onClick={onClose} />
      <div className="relative flex max-h-[28rem] w-[24rem] flex-col overflow-hidden rounded-xl bg-white shadow-2xl dark:bg-gray-800">
        <div className="flex shrink-0 items-center justify-between border-b border-neutral-100 px-4 py-3 dark:border-neutral-700">
          <span className="min-w-0 truncate text-sm text-gray-700 dark:text-gray-200">
            把 <span className="font-mono text-indigo-500">{word.name}</span> 加入词单
          </span>
          <button type="button" onClick={onClose} title="关闭" className="ml-2 shrink-0 text-gray-400 hover:text-gray-600">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="customized-scrollbar min-h-0 flex-1 overflow-y-auto p-2">
          {lists.length === 0 && <p className="px-2 py-6 text-center text-xs text-gray-400">还没有词单，在下面新建一个吧</p>}
          {lists.map((list) => {
            const listId = list.id ?? -1
            const joined = joinedIds.includes(listId)
            return (
              <button
                key={listId}
                type="button"
                onClick={() => void toggleList(listId)}
                className={classNames(
                  'mb-1 flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors',
                  joined
                    ? 'bg-indigo-50 text-indigo-600 dark:bg-gray-700 dark:text-indigo-300'
                    : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700',
                )}
              >
                <span className="truncate">{list.name}</span>
                <span className="flex shrink-0 items-center gap-2 text-xs text-gray-400">
                  {counts[listId] ?? 0}
                  {joined ? <Check className="h-4 w-4 text-indigo-500" /> : <Plus className="h-4 w-4" />}
                </span>
              </button>
            )
          })}
        </div>

        <form
          className="flex shrink-0 items-center gap-2 border-t border-neutral-100 p-3 dark:border-neutral-700"
          onSubmit={(event) => {
            event.preventDefault()
            void handleCreate()
          }}
        >
          <input
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
            autoFocus
            placeholder="新建词单并加入"
            className="h-9 min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-2 text-sm outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="h-9 shrink-0 rounded-lg bg-indigo-400 px-3 text-sm text-white hover:opacity-90 disabled:opacity-50"
          >
            新建
          </button>
        </form>
      </div>
    </div>
  )
}
