import { TypingContext, TypingStateActionType } from '../../store'
import type { TypingMistakeItem } from '@/store'
import { isMarkdownPracticeAtom, mdMistakeTargetListAtom, typingRecentMistakesAtom, typingUndoNoticeAtom, typingVerifyAtom } from '@/store'
import { useWordLists } from '@/utils/db/word-list'
import { useAtom, useAtomValue } from 'jotai'
import { useContext, useEffect } from 'react'

/** typing 模式的「最近错题」：验证答对后删除对应的 wordRecord */
export default function TypingUndoPanel() {
  const { state, dispatch } = useContext(TypingContext) ?? {}
  const isMarkdownPractice = useAtomValue(isMarkdownPracticeAtom)
  const recent = useAtomValue(typingRecentMistakesAtom)
  const [verify, setVerify] = useAtom(typingVerifyAtom)
  const [notice, setNotice] = useAtom(typingUndoNoticeAtom)
  const [targetListId, setTargetListId] = useAtom(mdMistakeTargetListAtom)
  const lists = useWordLists()

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 3000)
    return () => window.clearTimeout(timer)
  }, [notice, setNotice])

  if (isMarkdownPractice || !state || !dispatch) return null
  if (!verify && recent.length === 0 && !notice) return null

  const startVerify = (item: TypingMistakeItem) => {
    if (verify || state.isFinished) return
    setVerify({ ...item, previousIndex: state.chapterData.index })
    dispatch({ type: TypingStateActionType.GO_TO_WORD, payload: { index: item.index } })
  }

  const cancelVerify = () => {
    if (!verify) return
    setVerify(null)
    dispatch({ type: TypingStateActionType.GO_TO_WORD, payload: { index: verify.previousIndex } })
  }

  return (
    <div className="fixed bottom-6 right-6 z-30 w-64 rounded-xl border border-gray-200 bg-white/95 p-3 text-xs shadow-xl backdrop-blur dark:border-gray-600 dark:bg-gray-800/95">
      <p className="mb-2 font-medium text-gray-600 dark:text-gray-300">最近错题</p>
      {verify ? (
        <div className="rounded-lg bg-indigo-50 p-2 dark:bg-indigo-900/40">
          <p className="mb-1 text-[11px] text-indigo-600 dark:text-indigo-300">验证中：{verify.word}（答对后撤销）</p>
          <button
            type="button"
            onClick={(event) => {
              event.currentTarget.blur()
              cancelVerify()
            }}
            className="rounded border border-indigo-200 px-2 py-0.5 text-[11px] text-indigo-600"
          >
            取消验证
          </button>
        </div>
      ) : (
        <ul className="space-y-1">
          {recent.map((item) => (
            <li key={item.recordId} className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate text-gray-600 dark:text-gray-300">{item.word}</span>
              <button
                type="button"
                aria-label={`撤销错题 ${item.word}`}
                disabled={state.isFinished}
                onClick={(event) => {
                  event.currentTarget.blur()
                  startVerify(item)
                }}
                className="shrink-0 rounded px-1.5 py-0.5 text-[11px] text-red-500 hover:bg-red-50 disabled:opacity-40 dark:hover:bg-red-900/30"
              >
                撤销
              </button>
            </li>
          ))}
        </ul>
      )}
      {notice && <p className="mt-2 text-[11px] text-indigo-500">{notice}</p>}
      <label className="mt-3 block border-t border-gray-100 pt-2 text-[11px] text-gray-400 dark:border-gray-700">
        追加到
        <select
          aria-label="选择追加错题本"
          value={targetListId}
          onChange={(event) => setTargetListId(Number(event.target.value))}
          className="mt-1 w-full rounded border border-gray-200 bg-white px-2 py-1 text-[11px] text-gray-600 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200"
        >
          <option value={0}>默认错题本</option>
          {lists.map((list) => (
            <option key={list.id} value={list.id}>
              {list.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
