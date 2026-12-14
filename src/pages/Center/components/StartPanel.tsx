import { useStartWordListPractice } from '@/components/WordListCenter/hooks/useStartWordListPractice'
import {
  isWordListCenterOpenAtom,
  lastPracticeAtom,
  listPageMemoryAtom,
  mdPageMemoryAtom,
  startSlotsAtom,
  wordListCenterTabAtom,
} from '@/store'
import type { IWordList } from '@/utils/db/word-list'
import { useWordListItems, useWordLists } from '@/utils/db/word-list'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { ArrowRight, BookOpen, FileText, Library, Link2, Sparkles, Unlink } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

const SLOT_IDS = ['slot-1', 'slot-2', 'slot-3', 'slot-4', 'slot-5']

type StartPanelProps = {
  onOpenText: () => void
  onOpenReading: () => void
}

export default function StartPanel({ onOpenText, onOpenReading }: StartPanelProps) {
  const navigate = useNavigate()
  const lists = useWordLists()
  const [slots, setSlots] = useAtom(startSlotsAtom)
  const [pickingSlot, setPickingSlot] = useState<string | null>(null)
  const startPractice = useStartWordListPractice()
  const listPageMemory = useAtomValue(listPageMemoryAtom)
  const mdPageMemory = useAtomValue(mdPageMemoryAtom)
  const lastPractice = useAtomValue(lastPracticeAtom)
  const setIsWordListOpen = useSetAtom(isWordListCenterOpenAtom)
  const setWordListTab = useSetAtom(wordListCenterTabAtom)
  const lastItems = useWordListItems(lastPractice && lastPractice.type !== 'dict' ? lastPractice.listId : undefined)

  const handleContinue = () => {
    if (lastPractice && lastPractice.type !== 'dict' && lastItems.length > 0) {
      void startPractice(lastItems)
      return
    }
    navigate('/')
  }

  // 列表被删除后自动清理失效槽位
  useEffect(() => {
    if (lists.length === 0) return
    const ids = new Set(lists.map((list) => list.id))
    setSlots((old) => {
      let changed = false
      const next = { ...old }
      for (const key of Object.keys(next)) {
        if (!ids.has(next[key])) {
          delete next[key]
          changed = true
        }
      }
      return changed ? next : old
    })
  }, [lists, setSlots])

  const chapterOf = (list: IWordList | undefined) => {
    if (list?.id === undefined) return 0
    return list.kind === 'markdown' ? mdPageMemory[String(list.id)] ?? 0 : listPageMemory[String(list.id)] ?? 0
  }

  const listById = useMemo(() => new Map(lists.map((list) => [list.id, list])), [lists])

  const bind = (slotId: string, listId: number) => {
    setSlots((old) => ({ ...old, [slotId]: listId }))
    setPickingSlot(null)
  }

  const unbind = (slotId: string) => {
    setSlots((old) => {
      const next = { ...old }
      delete next[slotId]
      return next
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-700 dark:text-gray-100">开始</h1>
          <p className="mt-1 text-xs text-gray-400">选一张卡开始，或直接继续上次</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setWordListTab(0)
              setIsWordListOpen(true)
            }}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 transition-colors hover:border-indigo-200 hover:text-indigo-500 dark:border-gray-700 dark:text-gray-300"
          >
            单词列表
          </button>
          <button
            type="button"
            onClick={handleContinue}
            className="flex items-center gap-1 rounded-lg bg-indigo-500 px-3 py-2 text-sm text-white transition-colors hover:bg-indigo-600"
          >
            继续上次
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          data-testid="start-card-md"
          onClick={() => navigate('/markdown')}
          className="flex min-h-[112px] flex-col items-start justify-between rounded-2xl border border-gray-100 bg-white p-4 text-left shadow-sm transition-colors hover:border-indigo-200 hover:bg-indigo-50/40 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700/60"
        >
          <FileText className="h-5 w-5 text-indigo-500" />
          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-100">从 Markdown 开始</p>
            <p className="mt-0.5 text-xs text-gray-400">生成并查看 MD 列表</p>
          </div>
        </button>

        <button
          type="button"
          data-testid="start-card-text"
          onClick={onOpenText}
          className="flex min-h-[112px] flex-col items-start justify-between rounded-2xl border border-gray-100 bg-white p-4 text-left shadow-sm transition-colors hover:border-indigo-200 hover:bg-indigo-50/40 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700/60"
        >
          <BookOpen className="h-5 w-5 text-indigo-500" />
          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-100">长文本练习</p>
            <p className="mt-0.5 text-xs text-gray-400">生成并查看文本列表</p>
          </div>
        </button>

        <button
          type="button"
          data-testid="start-card-reading"
          onClick={onOpenReading}
          className="flex min-h-[112px] flex-col items-start justify-between rounded-2xl border border-gray-100 bg-white p-4 text-left shadow-sm transition-colors hover:border-indigo-200 hover:bg-indigo-50/40 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700/60"
        >
          <Sparkles className="h-5 w-5 text-indigo-500" />
          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-100">阅读模式</p>
            <p className="mt-0.5 text-xs text-gray-400">文章、选词、加入列表</p>
          </div>
        </button>

        <button
          type="button"
          data-testid="start-card-gallery"
          onClick={() => navigate('/gallery')}
          className="flex min-h-[112px] flex-col items-start justify-between rounded-2xl border border-gray-100 bg-white p-4 text-left shadow-sm transition-colors hover:border-indigo-200 hover:bg-indigo-50/40 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700/60"
        >
          <Library className="h-5 w-5 text-indigo-500" />
          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-100">原版词库</p>
            <p className="mt-0.5 text-xs text-gray-400">浏览、切换原版词典</p>
          </div>
        </button>

        {SLOT_IDS.map((slotId) => (
          <SlotCard
            key={slotId}
            slotId={slotId}
            list={slots[slotId] === undefined ? undefined : listById.get(slots[slotId])}
            lists={lists}
            chapter={chapterOf(listById.get(slots[slotId]))}
            picking={pickingSlot === slotId}
            onPick={() => setPickingSlot(slotId)}
            onCancelPick={() => setPickingSlot(null)}
            onBind={(listId) => bind(slotId, listId)}
            onUnbind={() => unbind(slotId)}
            startPractice={startPractice}
          />
        ))}
      </div>
    </div>
  )
}

type SlotCardProps = {
  slotId: string
  list: IWordList | undefined
  lists: IWordList[]
  chapter: number
  picking: boolean
  onPick: () => void
  onCancelPick: () => void
  onBind: (listId: number) => void
  onUnbind: () => void
  startPractice: ReturnType<typeof useStartWordListPractice>
}

function SlotCard({ slotId, list, lists, chapter, picking, onPick, onCancelPick, onBind, onUnbind, startPractice }: SlotCardProps) {
  const listId = list?.id
  const items = useWordListItems(listId)

  return (
    <div
      data-testid={`start-slot-${slotId}`}
      className="relative flex min-h-[112px] flex-col justify-between rounded-2xl border border-dashed border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800"
    >
      {list ? (
        <>
          <button
            type="button"
            data-testid="start-slot-unbind"
            title="解除绑定"
            onClick={onUnbind}
            className="absolute right-3 top-3 rounded p-1 text-gray-300 hover:bg-red-50 hover:text-red-500 dark:hover:bg-gray-700"
          >
            <Unlink className="h-3.5 w-3.5" />
          </button>
          <div>
            <p className="truncate pr-6 text-sm font-medium text-gray-700 dark:text-gray-100">{list.name}</p>
            <p className="mt-0.5 text-xs text-gray-400">
              {list.kind === 'markdown' ? 'Markdown' : '词单'} · {items.length} 条 · 第 {chapter + 1} 章
            </p>
          </div>
          <button
            type="button"
            data-testid="start-slot-practice"
            onClick={() => void startPractice(items)}
            className="mt-2 flex items-center gap-1 text-xs font-medium text-indigo-500 hover:text-indigo-600"
          >
            练习
            <ArrowRight className="h-3 w-3" />
          </button>
        </>
      ) : picking ? (
        <div className="flex h-full flex-col gap-1 overflow-y-auto">
          <p className="text-xs text-gray-400">选择要绑定的列表</p>
          <div className="customized-scrollbar max-h-40 overflow-y-auto">
            {lists.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => item.id !== undefined && onBind(item.id)}
                className="flex w-full items-center gap-1 rounded px-1.5 py-1 text-left text-xs text-gray-600 hover:bg-indigo-50 dark:text-gray-300 dark:hover:bg-gray-700"
              >
                {item.name}
              </button>
            ))}
            {lists.length === 0 && <p className="text-xs text-gray-400">还没有列表</p>}
          </div>
          <button type="button" onClick={onCancelPick} className="text-left text-xs text-gray-400 hover:text-gray-600">
            取消
          </button>
        </div>
      ) : (
        <button
          type="button"
          data-testid="start-slot-bind"
          onClick={onPick}
          className="flex h-full flex-col items-center justify-center gap-1 text-gray-400 hover:text-indigo-500"
        >
          <Link2 className="h-5 w-5" />
          <span className="text-xs">绑定列表</span>
        </button>
      )}
    </div>
  )
}
