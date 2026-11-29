$ErrorActionPreference = 'Stop'

function Set-Once([string]$path, [string]$old, [string]$new) {
  $full = (Resolve-Path $path).ProviderPath
  $text = [IO.File]::ReadAllText($full)
  $old = $old.TrimEnd("`r", "`n")
  $new = $new.TrimEnd("`r", "`n")
  $count = ([regex]::Matches($text, [regex]::Escape($old))).Count
  if ($count -ne 1) { throw "expected 1 match, got $count" }
  [IO.File]::WriteAllText($full, $text.Replace($old, $new))
  Write-Output "OK"
}

# ---------- Center page ----------
$center = 'src\pages\Center\index.tsx'

Set-Once $center @'
import FeatureOverview from './components/FeatureOverview'
import ListManagerPanel from './components/ListManagerPanel'
import TextPracticePanel from './components/TextPracticePanel'
'@ @'
import FeatureOverview from './components/FeatureOverview'
import ListManagerPanel from './components/ListManagerPanel'
import PromptLibraryPanel from './components/PromptLibraryPanel'
import TextPracticePanel from './components/TextPracticePanel'
'@

Set-Once $center "import { AlignLeft, ArrowLeft, BookOpen, ListChecks } from 'lucide-react'" "import { AlignLeft, ArrowLeft, BookOpen, ListChecks, Sparkles } from 'lucide-react'"

Set-Once $center "type TabKey = 'overview' | 'text' | 'lists'" "type TabKey = 'overview' | 'text' | 'lists' | 'prompts'"

Set-Once $center @'
  { key: 'lists', label: '列表管理', icon: <ListChecks className="h-4 w-4" /> },
]
'@ @'
  { key: 'lists', label: '列表管理', icon: <ListChecks className="h-4 w-4" /> },
  { key: 'prompts', label: '常用提示词', icon: <Sparkles className="h-4 w-4" /> },
]
'@

Set-Once $center @'
              {tab === 'lists' && <ListManagerPanel />}
'@ @'
              {tab === 'lists' && <ListManagerPanel />}
              {tab === 'prompts' && <PromptLibraryPanel />}
'@

# ---------- List manager: export ----------
$list = 'src\pages\Center\components\ListManagerPanel.tsx'

Set-Once $list @'
import { createWordList,
'@ @'
import type { ListExportFormat } from '@/utils/export/list-export'
import { buildListExport } from '@/utils/export/list-export'
import { Popover } from '@headlessui/react'
import { saveAs } from 'file-saver'
import { createWordList,
'@

Set-Once $list "import { Pencil, Play, Plus, Trash2 } from 'lucide-react'" "import { Download, Pencil, Play, Plus, Trash2 } from 'lucide-react'"

Set-Once $list @'
export default function ListManagerPanel() {
'@ @'
const EXPORT_OPTIONS: Array<{ format: ListExportFormat; label: string; hint: string }> = [
  { format: 'markdown', label: 'Markdown 练习', hint: '可直接导入 Markdown 单元练习' },
  { format: 'text', label: '纯文本', hint: '每行一个词 / 一句，适合喂给 AI' },
  { format: 'json', label: 'JSON 备份', hint: '完整条目数据' },
]

export default function ListManagerPanel() {
'@

Set-Once $list @'
  const handleRemoveItem = async (word: string) => {
    if (selectedList?.id === undefined) return
    await removeWordFromWordList(selectedList.id, word)
  }
'@ @'
  const handleRemoveItem = async (word: string) => {
    if (selectedList?.id === undefined) return
    await removeWordFromWordList(selectedList.id, word)
  }

  const handleExport = (format: ListExportFormat) => {
    if (!selectedList) return
    const file = buildListExport(format, selectedList.name, items)
    saveAs(new Blob([file.content], { type: file.mime }), file.filename)
  }
'@

Set-Once $list @'
                <button
                  type="button"
                  aria-label="重命名列表"
'@ @'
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
'@

Write-Output 'patched'
