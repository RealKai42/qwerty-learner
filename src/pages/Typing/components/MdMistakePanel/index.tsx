import { TypingContext, TypingStateActionType } from '../../store'
import type { MdMistakeItem } from '@/store'
import { isMarkdownPracticeAtom, mdMistakeNoticeAtom, mdMistakeTargetListAtom, mdRecentMistakesAtom, mdVerifyAtom } from '@/store'
import { useWordLists } from '@/utils/db/word-list'
import { useAtom, useAtomValue } from 'jotai'
import { useContext, useEffect } from 'react'

/**
 * MD 练习的错题面板：最近 5 条错题 + 目标列表 + 验证删除。
 * 只在 Markdown 练习里渲染。
 */
export default function MdMistakePanel() {
  const { state, dispatch } = useContext(TypingContext) ?? {}
  const lists = useWordLists()
  const [targetListId, setTargetListId] = useAtom(mdMistakeTargetListAtom)
  const [verify, setVerify] = useAtom(mdVerifyAtom)
  const [notice, setNotice] = useAtom(mdMistakeNoticeAtom)
  const recent = useAtomValue(mdRecentMistakesAtom)
  const isMarkdownPractice = useAtomValue(isMarkdownPracticeAtom)

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 3000)
    return () => window.clearTimeout(timer)
  }, [notice, setNotice])

  if (!isMarkdownPractice || !state || !dispatch) return null

  const startVerify = (item: MdMistakeItem) => {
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
    <div className="fixed bottom-6 right-6 z-30 w-72 rounded-xl border border-gray-200 bg-white/95 p-3 text-xs shadow-xl backdrop-blur dark:border-gray-600 dark:bg-gray-800/95">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="shrink-0 font-medium text-gray-600 dark:text-gray-300">错题</span>
        <select
          value={targetListId}
          onChange={(event) => setTargetListId(Number(event.target.value))}
          title="错题写入的列表"
          className="min-w-0 flex-1 rounded border border-gray-200 px-1.5 py-1 text-[11px] dark:border-gray-600 dark:bg-gray-700"
        >
          <option value={0}>默认：错题本</option>
          {lists.map((list) => (
            <option key={list.id} value={list.id}>
              {list.name}
            </option>
          ))}
        </select>
      </div>

      {verify ? (
        <div className="rounded-lg bg-indigo-50 p-2 dark:bg-indigo-900/40">
          <p className="mb-1 text-[11px] text-indigo-600 dark:text-indigo-300">验证中：{verify.word}（答对后删除）</p>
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
      ) : recent.length === 0 ? (
        <p className="text-[11px] text-gray-400">本次练习暂无错题</p>
      ) : (
        <ul className="space-y-1">
          {recent.map((item) => (
            <li key={`${item.listId}-${item.index}-${item.word}`} className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate text-gray-600 dark:text-gray-300">{item.word}</span>
              <button
                type="button"
                aria-label={`删除错题 ${item.word}`}
                disabled={state.isFinished}
                onClick={(event) => {
                  event.currentTarget.blur()
                  startVerify(item)
                }}
                className="shrink-0 rounded px-1.5 py-0.5 text-[11px] text-red-500 hover:bg-red-50 disabled:opacity-40 dark:hover:bg-red-900/30"
              >
                删除
              </button>
            </li>
          ))}
        </ul>
      )}

      {notice && <p className="mt-2 text-[11px] text-indigo-500">{notice}</p>}
    </div>
  )
}
