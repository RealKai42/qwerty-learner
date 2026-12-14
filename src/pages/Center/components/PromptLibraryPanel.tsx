import { fetchPrompts } from '../prompt-loader'
import type { PromptItem } from '../prompts'
import { copyText } from '@/utils/clipboard'
import classNames from 'classnames'
import { Check, Copy, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * 常用提示词库：给免费智能助手用的提示词模板，一键复制。
 * 目标是把「单词表 / 文章 / 错题本」快速转换成应用支持的格式。
 */
export default function PromptLibraryPanel() {
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [failedId, setFailedId] = useState<string | null>(null)
  const [prompts, setPrompts] = useState<PromptItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const timerRef = useRef<number>()
  const preRefs = useRef<Record<string, HTMLPreElement | null>>({})

  useEffect(() => {
    return () => window.clearTimeout(timerRef.current)
  }, [])

  useEffect(() => {
    let cancelled = false

    setIsLoading(true)
    setLoadError(null)

    void fetchPrompts()
      .then((items) => {
        if (!cancelled) setPrompts(items)
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : '提示词加载失败')
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const handleCopy = useCallback((prompt: PromptItem) => {
    void copyText(prompt.prompt).then((ok) => {
      window.clearTimeout(timerRef.current)

      if (ok) {
        setFailedId(null)
        setCopiedId(prompt.id)
        timerRef.current = window.setTimeout(() => setCopiedId(null), 2000)
        return
      }

      // 复制失败：选中提示词文本，让用户可以直接 ⌘C / Ctrl+C
      setCopiedId(null)
      setFailedId(prompt.id)
      timerRef.current = window.setTimeout(() => setFailedId(null), 5000)

      const pre = preRefs.current[prompt.id]
      if (pre) {
        const selection = window.getSelection()
        selection?.removeAllRanges()
        const range = document.createRange()
        range.selectNodeContents(pre)
        selection?.addRange(range)
      }
    })
  }, [])

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl border border-indigo-100 bg-white p-5 text-sm leading-6 text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">
        <p className="mb-1 flex items-center gap-2 font-medium text-gray-700 dark:text-gray-200">
          <Sparkles className="h-4 w-4 text-indigo-400" />
          常用提示词
        </p>
        把下面的提示词复制到任意免费智能助手里，按提示粘贴你的单词表 / 文章 / 错题，就能得到可直接导入的格式。
        提示词里的【…】是给你替换的占位符。
      </div>

      {isLoading && <p className="text-sm text-gray-400">提示词加载中…</p>}

      {!isLoading && loadError && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-200">
          <p>{loadError}</p>
          <button
            type="button"
            onClick={() => setReloadKey((old) => old + 1)}
            className="mt-2 rounded border border-amber-300 px-2 py-1 text-xs"
          >
            重新加载
          </button>
        </div>
      )}

      {!isLoading &&
        !loadError &&
        prompts.map((prompt) => (
          <div key={prompt.id} className="rounded-2xl border border-gray-100 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-200">{prompt.title}</h3>
                <p className="mt-1 text-xs text-gray-400">{prompt.description}</p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(prompt)}
                className={classNames(
                  'flex shrink-0 items-center gap-1 rounded-lg border px-3 py-1.5 text-xs transition-colors',
                  copiedId === prompt.id
                    ? 'border-green-200 bg-green-50 text-green-600 dark:border-green-700 dark:bg-green-900/30 dark:text-green-300'
                    : 'border-gray-200 text-gray-500 hover:border-indigo-300 hover:text-indigo-500 dark:border-gray-600 dark:text-gray-300',
                )}
              >
                {copiedId === prompt.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedId === prompt.id ? '已复制' : '复制'}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-1">
              {prompt.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] text-indigo-500 dark:bg-indigo-900/40 dark:text-indigo-300"
                >
                  {tag}
                </span>
              ))}
            </div>

            <pre
              ref={(node) => {
                preRefs.current[prompt.id] = node
              }}
              className="customized-scrollbar allow-select mt-3 max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg bg-stone-50 p-3 text-xs leading-5 text-gray-600 dark:bg-gray-900 dark:text-gray-300"
            >
              {prompt.prompt}
            </pre>

            {failedId === prompt.id && (
              <p className="mt-2 text-[11px] text-amber-600 dark:text-amber-300">复制失败：已选中提示词文本，请按 ⌘C / Ctrl+C 手动复制。</p>
            )}
          </div>
        ))}
    </div>
  )
}
