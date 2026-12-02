import { useStartWordListPractice } from '@/components/WordListCenter/hooks/useStartWordListPractice'
import { Button } from '@/components/ui/button'
import { toPlainText } from '@/core/practice'
import { applyManualLevel } from '@/core/practice/level'
import type { CsvParseMode } from '@/utils/csv-word-list'
import { parseCsvWordList } from '@/utils/csv-word-list'
import type { IWordListItem } from '@/utils/db/word-list'
import {
  addWordNameToWordList,
  appendCsvWordList,
  createWordList,
  deleteWordList,
  importCsvWordList,
  removeWordFromWordList,
  renameWordList,
  updateWordListItemStats,
  useWordListCounts,
  useWordListItems,
  useWordLists,
} from '@/utils/db/word-list'
import type { ListExportFormat } from '@/utils/export/list-export'
import { buildListExport } from '@/utils/export/list-export'
import { Popover } from '@headlessui/react'
import classNames from 'classnames'
import { saveAs } from 'file-saver'
import { Download, Pencil, Play, Plus, Trash2, Upload } from 'lucide-react'
import type { ChangeEvent } from 'react'
import { useEffect, useState } from 'react'

/** 条目的副标题：文本条目显示句子，单词条目显示释义 */
function entrySubtitle(item: IWordListItem): string {
  if (item.kind === 'text') return toPlainText(item.content)
  return item.data?.trans.join('；') ?? ''
}

/** 列表管理：新建 / 重命名 / 删除列表，查看条目（词 + 句子 + 来源 + 次数），可直接练习 */
const EXPORT_OPTIONS: Array<{ format: ListExportFormat; label: string; hint: string }> = [
  { format: 'markdown', label: 'Markdown 练习', hint: '可直接导入 Markdown 单元练习' },
  { format: 'text', label: '纯文本', hint: '每行一个词 / 一句，适合喂给 AI' },
  { format: 'json', label: 'JSON 备份', hint: '完整条目数据' },
]

export default function ListManagerPanel() {
  const lists = useWordLists()
  const counts = useWordListCounts()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const items = useWordListItems(selectedId ?? undefined)
  const startPractice = useStartWordListPractice()

  const [draftName, setDraftName] = useState('')
  const [isRenaming, setIsRenaming] = useState(false)
  const [renameDraft, setRenameDraft] = useState('')

  const [csvOpen, setCsvOpen] = useState(false)
  const [csvName, setCsvName] = useState('')
  const [csvText, setCsvText] = useState('')
  const [csvError, setCsvError] = useState<string | null>(null)
  const [csvMode, setCsvMode] = useState<CsvParseMode>('pairs')
  const [csvAppend, setCsvAppend] = useState(false)

  const [manualWord, setManualWord] = useState('')
  const [manualNotice, setManualNotice] = useState('')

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

  const handleCreate = async () => {
    const listId = await createWordList(draftName)
    setDraftName('')
    setSelectedId(listId)
  }

  const handleRename = async () => {
    if (selectedList?.id === undefined) return
    await renameWordList(selectedList.id, renameDraft)
    setIsRenaming(false)
  }

  const handleDelete = async () => {
    if (selectedList?.id === undefined) return
    if (!window.confirm(`确定删除列表「${selectedList.name}」吗？该操作不可撤销。`)) return
    await deleteWordList(selectedList.id)
    setSelectedId(null)
  }

  const handleRemoveItem = async (word: string) => {
    if (selectedList?.id === undefined) return
    await removeWordFromWordList(selectedList.id, word)
  }

  const handleSetLevel = async (item: IWordListItem, level: number) => {
    if (item.id === undefined) return
    await updateWordListItemStats(item.id, applyManualLevel(item, level))
  }

  const handleManualAdd = async () => {
    if (selectedList?.id === undefined) return
    const raw = manualWord.trim()
    if (!raw) return

    const [rawName, rawTrans = ''] = raw.split(',')
    const name = rawName.trim()
    if (!name) return
    const trans = rawTrans
      .split(/[;；]/)
      .map((item) => item.trim())
      .filter((item) => item.length > 0)

    const added = await addWordNameToWordList(selectedList.id, name, trans)
    setManualNotice(added ? `已添加「${name}」` : `「${name}」已存在`)
    if (added) setManualWord('')
    window.setTimeout(() => setManualNotice(''), 2500)
  }

  const handleExport = (format: ListExportFormat) => {
    if (!selectedList) return
    const file = buildListExport(format, selectedList.name, items)
    saveAs(new Blob([file.content], { type: file.mime }), file.filename)
  }

  const handleCsvFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      setCsvText(String(reader.result ?? ''))
      if (!csvName.trim()) setCsvName(file.name.replace(/\.(csv|txt)$/i, ''))
    }
    reader.readAsText(file)
  }

  const handleCsvImport = async () => {
    const entries = parseCsvWordList(csvText, csvMode)
    if (entries.length === 0) {
      setCsvError('没有解析到有效单词，请检查「单词,释义」格式')
      return
    }

    if (csvAppend) {
      if (selectedList?.id === undefined) {
        setCsvError('请先在左侧选择一个列表')
        return
      }
      await appendCsvWordList(selectedList.id, entries)
      setCsvOpen(false)
      setCsvText('')
      setCsvName('')
      setCsvError(null)
      setSelectedId(selectedList.id)
      return
    }

    const listId = await importCsvWordList(csvName.trim() || 'CSV 导入', entries)
    setCsvOpen(false)
    setCsvText('')
    setCsvName('')
    setCsvError(null)
    setSelectedId(listId)
  }

  return (
    <div className="flex min-h-[28rem] flex-col gap-4 rounded-2xl border border-gray-100 bg-white p-0 dark:border-gray-700 dark:bg-gray-800 sm:flex-row">
      <div className="flex w-full shrink-0 flex-col border-b border-gray-100 dark:border-gray-700 sm:w-56 sm:border-b-0 sm:border-r">
        <div className="customized-scrollbar min-h-0 flex-1 overflow-y-auto p-2">
          {lists.length === 0 && <p className="px-3 py-4 text-xs text-gray-400">还没有列表，在下面新建一个</p>}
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
          className="flex shrink-0 items-center gap-1 border-t border-gray-100 p-2 dark:border-gray-700"
          onSubmit={(event) => {
            event.preventDefault()
            void handleCreate()
          }}
        >
          <input
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
            placeholder="新建列表名称"
            className="h-9 min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-2 text-sm outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
          />
          <button
            type="submit"
            aria-label="新建列表"
            title="新建列表"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-400 text-white hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
          </button>
        </form>

        <div className="border-t border-gray-100 p-2 dark:border-gray-700">
          <button
            type="button"
            onClick={() => setCsvOpen(true)}
            className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-gray-200 px-2 py-2 text-xs text-gray-500 hover:border-indigo-300 hover:text-indigo-500 dark:border-gray-600 dark:text-gray-400"
          >
            <Upload className="h-3.5 w-3.5" />
            导入 CSV
          </button>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {!selectedList ? (
          <div className="flex h-full flex-col items-center justify-center gap-1 py-16 text-sm text-gray-400">
            <span>选择或新建一个列表</span>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 px-5 py-3 dark:border-gray-700">
              {isRenaming ? (
                <input
                  value={renameDraft}
                  onChange={(event) => setRenameDraft(event.target.value)}
                  autoFocus
                  placeholder="列表名称"
                  onBlur={() => void handleRename()}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void handleRename()
                    if (event.key === 'Escape') setIsRenaming(false)
                  }}
                  className="h-9 w-48 rounded-lg border border-gray-200 bg-white px-2 text-sm outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
                />
              ) : (
                <span className="max-w-[20rem] truncate text-base font-medium text-gray-700 dark:text-gray-200">{selectedList.name}</span>
              )}
              <span className="text-xs text-gray-400">{items.length} 条</span>
              <div className="ml-auto flex items-center gap-2">
                <Button size="sm" type="button" disabled={items.length === 0} onClick={() => startPractice(items)}>
                  <Play className="mr-1 h-4 w-4" />
                  练习这个列表
                </Button>
                <Popover className="relative">
                  <Popover.Button
                    type="button"
                    disabled={items.length === 0}
                    aria-label="导出列表"
                    title="导出列表"
                    className="rounded p-1.5 text-gray-400 hover:bg-indigo-100 hover:text-indigo-500 disabled:opacity-40 dark:hover:bg-gray-600"
                  >
                    <Download className="h-4 w-4" />
                  </Popover.Button>
                  <Popover.Panel className="absolute right-0 z-30 mt-2 w-48 rounded-xl border border-gray-100 bg-white p-1 shadow-lg dark:border-gray-700 dark:bg-gray-800">
                    {EXPORT_OPTIONS.map((option) => (
                      <button
                        key={option.format}
                        type="button"
                        onClick={() => handleExport(option.format)}
                        className="block w-full rounded-lg px-3 py-2 text-left text-xs text-gray-600 hover:bg-indigo-50 dark:text-gray-300 dark:hover:bg-gray-700"
                      >
                        <span className="block">{option.label}</span>
                        <span className="block text-[11px] text-gray-400">{option.hint}</span>
                      </button>
                    ))}
                  </Popover.Panel>
                </Popover>
                <button
                  type="button"
                  aria-label="重命名列表"
                  title="重命名列表"
                  onClick={() => {
                    setRenameDraft(selectedList.name)
                    setIsRenaming(true)
                  }}
                  className="rounded p-1.5 text-gray-400 hover:bg-indigo-100 hover:text-indigo-500 dark:hover:bg-gray-600"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="删除列表"
                  title="删除列表"
                  onClick={() => void handleDelete()}
                  className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-gray-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <form
              className="flex items-center gap-2 border-b border-gray-100 px-5 py-2 dark:border-gray-700"
              onSubmit={(event) => {
                event.preventDefault()
                void handleManualAdd()
              }}
            >
              <input
                value={manualWord}
                onChange={(event) => setManualWord(event.target.value)}
                placeholder="手动添加：单词 或 单词,释义"
                className="h-8 min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-2 text-xs outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
              />
              <button
                type="submit"
                aria-label="添加单词"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-400 text-white hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </form>
            {manualNotice && <p className="px-5 pt-1 text-[11px] text-indigo-500">{manualNotice}</p>}

            <div className="customized-scrollbar min-h-0 flex-1 overflow-y-auto px-3 py-2">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-1 py-16 text-sm text-gray-400">
                  <span>列表还是空的</span>
                  <span className="text-xs text-gray-300 dark:text-gray-500">
                    从「词库单词」「生词本」加入，或在长文本练习里按 Enter 记入
                  </span>
                </div>
              ) : (
                items.map((item, index) => (
                  <div
                    key={item.id ?? `${item.word}-${index}`}
                    className="flex items-start gap-3 border-b border-gray-50 px-2 py-2 last:border-b-0 dark:border-gray-700/60"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="shrink-0 font-mono text-sm text-gray-700 dark:text-gray-200">{item.word}</span>
                        {item.mistake && (
                          <span className="shrink-0 rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] text-indigo-500 dark:bg-indigo-900/50 dark:text-indigo-300">
                            {item.mistake.source} · {item.mistake.count} 次
                          </span>
                        )}
                        <span className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-500 dark:bg-gray-700 dark:text-gray-300">
                          Lv {item.level ?? 0} · 连续 {item.streak ?? 0}
                        </span>
                        {item.rusty && (
                          <span className="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-600 dark:bg-amber-900/40 dark:text-amber-300">
                            生疏
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-gray-400">{entrySubtitle(item)}</p>
                    </div>
                    <select
                      value={item.level ?? 0}
                      aria-label={`设置 ${item.word} 的等级`}
                      title="手动调整活跃等级（会清零连续次数）"
                      onChange={(event) => void handleSetLevel(item, Number(event.target.value))}
                      className="mt-0.5 shrink-0 rounded border border-gray-200 px-1 py-0.5 text-[11px] text-gray-500 dark:border-gray-600 dark:bg-gray-700"
                    >
                      {[0, 1, 2, 3, 4].map((level) => (
                        <option key={level} value={level}>
                          Lv{level}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      aria-label="移出列表"
                      title="移出列表"
                      onClick={() => void handleRemoveItem(item.word)}
                      className="mt-0.5 shrink-0 rounded p-1 text-gray-300 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-gray-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>

      {csvOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-xl dark:bg-gray-800">
            <h3 className="mb-3 text-base font-medium text-gray-700 dark:text-gray-100">导入 CSV 单词表</h3>

            <input
              value={csvName}
              onChange={(event) => setCsvName(event.target.value)}
              placeholder="列表名称（默认 CSV 导入）"
              className="mb-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-700"
            />

            <div className="mb-2 flex flex-wrap items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
              <label className="flex items-center gap-1">
                <input type="radio" checked={csvMode === 'pairs'} onChange={() => setCsvMode('pairs')} />
                单词,释义[,音标]
              </label>
              <label className="flex items-center gap-1">
                <input type="radio" checked={csvMode === 'words'} onChange={() => setCsvMode('words')} />
                纯单词（每行一个，或逗号分隔的多个词）
              </label>
            </div>

            <label className="mb-2 flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
              <input type="checkbox" checked={csvAppend} onChange={(event) => setCsvAppend(event.target.checked)} />
              追加到当前列表{selectedList ? `（${selectedList.name}）` : '（先在左侧选择列表）'}
            </label>

            <label className="mb-2 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
              选择 .csv / .txt 文件
              <input type="file" accept=".csv,.txt,text/csv,text/plain" onChange={handleCsvFile} className="text-xs" />
            </label>

            <textarea
              value={csvText}
              onChange={(event) => setCsvText(event.target.value)}
              rows={10}
              placeholder={'单词,释义[,美音][,英音]\nabandon,放弃；抛弃\napple,苹果,ˈæpl,ˈæpl'}
              className="customized-scrollbar mb-2 w-full resize-y rounded-lg border border-gray-200 px-3 py-2 font-mono text-sm outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-700"
            />

            {csvError && <p className="mb-2 text-xs text-red-500">{csvError}</p>}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setCsvOpen(false)
                  setCsvError(null)
                }}
                className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-500 dark:border-gray-600"
              >
                取消
              </button>
              <button type="button" onClick={() => void handleCsvImport()} className="my-btn-primary rounded-lg px-4 py-1.5 text-sm">
                导入
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
