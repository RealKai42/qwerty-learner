import Layout from '@/components/Layout'
import MarkdownRenderer from '@/components/MarkdownRenderer'
import { Button } from '@/components/ui/button'
import { currentChapterAtom, listPracticeAtom, markdownPracticeAtom, mdPageMemoryAtom, reviewModeInfoAtom } from '@/store'
import { timeStamp2String } from '@/utils'
import type { IMarkdownList } from '@/utils/db/markdown-list'
import { createMarkdownList, deleteWordList, useMarkdownLists } from '@/utils/db/word-list'
import { parseMarkdownUnits } from '@/utils/markdown/parser'
import { resolvePageMemory } from '@/utils/page-memory'
import { useAtomValue, useSetAtom } from 'jotai'
import { ArrowLeft, Play, Trash2, Upload } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

const EXAMPLE = `## Unit 1

She **abandoned** the plan without a word.

---

## Unit 2

They **contributed** a lot to the project.

---

## Unit 3

We should **acknowledge** the difficulty.`

/**
 * Markdown 单元练习（独立页面，直接访问 /markdown）。
 * 导入：整段 Markdown → 分割线切单元 → **加粗** 作为练习词。
 */
export default function MarkdownPage() {
  const navigate = useNavigate()
  const lists = useMarkdownLists()
  const setMarkdownPractice = useSetAtom(markdownPracticeAtom)
  const setListPractice = useSetAtom(listPracticeAtom)
  const setCurrentChapter = useSetAtom(currentChapterAtom)
  const setReviewModeInfo = useSetAtom(reviewModeInfoAtom)
  const mdPageMemory = useAtomValue(mdPageMemoryAtom)

  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [notice, setNotice] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const units = useMemo(() => parseMarkdownUnits(text), [text])
  const practiceUnits = useMemo(() => units.filter((unit) => unit.words.length > 0), [units])
  const wordCount = useMemo(() => practiceUnits.reduce((sum, unit) => sum + unit.words.length, 0), [practiceUnits])
  const skippedCount = units.length - practiceUnits.length

  const handleImport = async () => {
    if (practiceUnits.length === 0 || isSaving) return

    setIsSaving(true)
    try {
      await createMarkdownList(title, units)
      setText('')
      setTitle('')
      const warning = units.map((unit) => unit.translationWarning).find(Boolean)
      setNotice(`已导入 ${practiceUnits.length} 个单元，共 ${wordCount} 个练习词${warning ? `；${warning}` : ''}`)
    } catch (error) {
      console.error(error)
      setNotice(error instanceof Error ? error.message : '导入失败')
    } finally {
      setIsSaving(false)
    }
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    setText(await file.text())
    if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''))
  }

  const startPractice = useCallback(
    (list: IMarkdownList) => {
      if (list.id === undefined) return
      setReviewModeInfo({ isReviewMode: false, reviewRecord: undefined })
      const legacyKey = list.sourceId === undefined ? undefined : String(list.sourceId)
      const startChapter = resolvePageMemory('mdPageMemory', mdPageMemory, String(list.id), legacyKey)
      window.localStorage.setItem('currentChapter', JSON.stringify(startChapter))
      setCurrentChapter(startChapter)
      setListPractice({ listId: list.id, name: list.name, practiceCount: 0 })
      setMarkdownPractice({ listId: list.id, name: list.name })

      navigate('/')
    },
    [mdPageMemory, navigate, setCurrentChapter, setListPractice, setMarkdownPractice, setReviewModeInfo],
  )

  const removeList = useCallback(async (list: IMarkdownList) => {
    if (list.id === undefined) return
    if (!window.confirm(`确定删除「${list.name}」吗？该操作不可撤销。`)) return
    await deleteWordList(list.id)
  }, [])

  return (
    <Layout>
      <div className="customized-scrollbar flex min-h-0 w-full flex-1 justify-center overflow-y-auto px-6 py-8">
        <div className="w-full max-w-4xl">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-700 dark:text-gray-100">Markdown 单元练习</h1>
              <p className="mt-2 text-sm leading-6 text-gray-500 dark:text-gray-400">
                粘贴一整段 Markdown，用分割线（
                <code className="rounded bg-gray-100 px-1 dark:bg-gray-700">---</code>
                ）分隔单元；每个单元里用 <strong className="font-semibold">**加粗**</strong> 标出的内容会作为打字练习，
                其余文字只作为上下文渲染。
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex shrink-0 items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-500 transition-colors hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-700"
            >
              <ArrowLeft className="h-4 w-4" />
              返回练习
            </button>
          </div>

          <section className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="词单名称（可留空）"
                className="h-10 w-64 rounded-lg border border-gray-200 bg-white px-3 text-sm outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
              />
              <Button variant="outline" size="sm" type="button" onClick={() => fileInputRef.current?.click()}>
                <Upload className="mr-1 h-4 w-4" />
                选择 .md 文件
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".md,.markdown,.txt,text/markdown,text/plain"
                className="hidden"
                onChange={(event) => void handleFile(event.target.files?.[0])}
              />
              <span className="text-xs text-gray-400">
                {practiceUnits.length} 个可练习单元 · {wordCount} 个练习词
                {skippedCount > 0 ? ` · 跳过 ${skippedCount} 个无加粗单元` : ''}
              </span>
            </div>

            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={10}
              spellCheck={false}
              placeholder={EXAMPLE}
              className="customized-scrollbar w-full resize-y rounded-lg border border-gray-200 bg-stone-50 p-3 font-mono text-sm leading-6 text-gray-700 outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200"
            />

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button type="button" onClick={() => void handleImport()} disabled={practiceUnits.length === 0 || isSaving}>
                导入并保存
              </Button>
              <button
                type="button"
                onClick={() => {
                  setText('')
                  setNotice('')
                }}
                className="text-sm text-gray-400 hover:text-gray-600"
              >
                清空
              </button>
              <button type="button" onClick={() => setText(EXAMPLE)} className="text-sm text-gray-400 hover:text-gray-600">
                填入示例
              </button>
              {notice && <span className="text-xs text-indigo-500">{notice}</span>}
            </div>

            {practiceUnits.length > 0 && (
              <div className="mt-4 max-h-64 overflow-y-auto rounded-lg border border-gray-100 bg-stone-50 p-4 dark:border-gray-700 dark:bg-gray-900">
                <p className="mb-2 text-xs text-gray-400">预览（前 2 个单元，黄色为练习词）</p>
                {practiceUnits.slice(0, 2).map((unit, index) => (
                  <div key={index} className={index > 0 ? 'mt-4 border-t border-gray-200 pt-4 dark:border-gray-700' : ''}>
                    <MarkdownRenderer
                      source={unit.source}
                      renderToken={(tokenIndex) => (
                        <mark
                          key={tokenIndex}
                          className="rounded bg-yellow-100 px-1 font-semibold text-gray-800 dark:bg-yellow-900/40 dark:text-gray-100"
                        >
                          {unit.words[tokenIndex] ?? ''}
                        </mark>
                      )}
                    />
                  </div>
                ))}
                {practiceUnits.length > 2 && <p className="mt-3 text-xs text-gray-400">仅预览前 2 个单元</p>}
              </div>
            )}
          </section>

          <section className="mt-8">
            <h2 className="mb-3 text-lg font-medium text-gray-600 dark:text-gray-300">已导入的词单</h2>
            {lists.length === 0 ? (
              <p className="text-sm text-gray-400">还没有导入过 Markdown 词单</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {lists.map((list) => (
                  <li
                    key={list.id}
                    className="flex items-center gap-3 rounded-xl border border-gray-100 bg-white px-4 py-3 dark:border-gray-700 dark:bg-gray-800"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-gray-700 dark:text-gray-200">{list.name}</p>
                      <p className="text-xs text-gray-400">
                        {list.unitCount} 个单元 · {list.wordCount} 个练习词 · {timeStamp2String(list.createTime)}
                      </p>
                    </div>
                    <Button size="sm" type="button" onClick={() => startPractice(list)}>
                      <Play className="mr-1 h-4 w-4" />
                      开始练习
                    </Button>
                    <button
                      type="button"
                      title="删除词单"
                      onClick={() => void removeList(list)}
                      className="rounded p-1.5 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-gray-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </Layout>
  )
}
