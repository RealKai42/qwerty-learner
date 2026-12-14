import { TypingContext, TypingStateActionType } from '../../store'
import type { PanelSelection } from './keyboard'
import { reducePanelKey } from './keyboard'
import type { MdCorrectItem, MdMistakeItem } from '@/store'
import {
  isMarkdownPracticeAtom,
  markdownPracticeAtom,
  mdCorrectTargetListAtom,
  mdMistakeNoticeAtom,
  mdMistakeTargetListAtom,
  mdRecentCorrectAtom,
  mdRecentMistakesAtom,
  mdVerifyAtom,
  mdVerifyNonceAtom,
} from '@/store'
import { captureMistakeContent, getOrCreateWordListByName, useWordLists } from '@/utils/db/word-list'
import { buildSinglePracticeWordSource } from '@/utils/markdown/parser'
import { dedupeRecent } from '@/utils/recent'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useCallback, useContext, useEffect, useState } from 'react'

/**
 * MD 练习面板：
 * - 上半区：最近正确（↓ 方向从分隔线往上，↑ 选择，↓/Enter 加入列表）
 * - 分隔线
 * - 下半区：最近错题（↓ 选择，↑/Enter 撤销，验证后删除）
 * - 底部：list add / list rm 两个目标列表
 */
export default function MdMistakePanel() {
  const { state, dispatch } = useContext(TypingContext) ?? {}
  const lists = useWordLists()
  const [targetListId, setTargetListId] = useAtom(mdMistakeTargetListAtom)
  const [correctTargetListId, setCorrectTargetListId] = useAtom(mdCorrectTargetListAtom)
  const [verify, setVerify] = useAtom(mdVerifyAtom)
  const [notice, setNotice] = useAtom(mdMistakeNoticeAtom)
  const setMdVerifyNonce = useSetAtom(mdVerifyNonceAtom)
  const setMdRecentMistakes = useSetAtom(mdRecentMistakesAtom)
  const setMdRecentCorrect = useSetAtom(mdRecentCorrectAtom)
  const recentMistakes = useAtomValue(mdRecentMistakesAtom)
  const recentCorrect = useAtomValue(mdRecentCorrectAtom)
  const markdownPractice = useAtomValue(markdownPracticeAtom)
  const isMarkdownPractice = useAtomValue(isMarkdownPracticeAtom)
  const [selection, setSelection] = useState<PanelSelection>(null)

  const addDisplay = dedupeRecent(recentCorrect, (item) => item.word).reverse()
  const rmDisplay = dedupeRecent(recentMistakes, (item) => item.word)
  const addTarget = correctTargetListId ?? targetListId

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 3000)
    return () => window.clearTimeout(timer)
  }, [notice, setNotice])

  // 列表变化后如果选中越界，关闭焦点
  useEffect(() => {
    if (!selection) return
    if (selection.section === 'add' && selection.index >= addDisplay.length) setSelection(null)
    if (selection.section === 'rm' && selection.index >= rmDisplay.length) setSelection(null)
  }, [addDisplay.length, rmDisplay.length, selection])

  const startVerify = useCallback(
    (item: MdMistakeItem) => {
      if (!state || !dispatch || verify || state.isFinished) return
      setSelection(null)
      setMdVerifyNonce((old) => old + 1)
      setVerify({ ...item, previousIndex: state.chapterData.index })
      // 当前词撤销：留在当前词，靠 nonce 重置输入；验证结束后再决定推进/重置
      if (item.index !== state.chapterData.index) {
        dispatch({ type: TypingStateActionType.GO_TO_WORD, payload: { index: item.index } })
      }
    },
    [dispatch, setMdVerifyNonce, setVerify, state, verify],
  )

  const cancelVerify = useCallback(() => {
    if (!verify || !dispatch) return
    setVerify(null)
    dispatch({ type: TypingStateActionType.GO_TO_WORD, payload: { index: verify.previousIndex } })
  }, [dispatch, setVerify, verify])

  const handleAdd = useCallback(
    async (item: MdCorrectItem) => {
      const content = buildSinglePracticeWordSource(item.unitSource, item.boldIndex)
      if (!content) return

      try {
        const listId = addTarget > 0 ? addTarget : await getOrCreateWordListByName('错题本')
        await captureMistakeContent({
          listId,
          word: item.word,
          content,
          source: '最近正确',
          documentId: String(markdownPractice?.listId ?? ''),
        })
        setMdRecentCorrect((old) => old.filter((entry) => entry.time !== item.time))
        const listName = addTarget > 0 ? lists.find((list) => list.id === addTarget)?.name ?? '列表' : '错题本'
        setNotice(`已加入「${listName}」`)
      } catch (error) {
        console.error(error)
        setNotice('加入失败')
      }
    },
    [addTarget, lists, markdownPractice?.listId, setMdRecentCorrect, setNotice],
  )

  const handleRmTarget = useCallback(
    (value: number) => {
      setTargetListId(value)
      // 切换错题本后旧候选的 listId 不再可信，清空撤销队列
      setMdRecentMistakes([])
      setSelection(null)
    },
    [setMdRecentMistakes, setTargetListId],
  )

  const handleAddTarget = useCallback(
    (value: number | null) => {
      setCorrectTargetListId(value)
      setSelection(null)
    },
    [setCorrectTargetListId],
  )

  // 键盘：↑/↓/Enter；捕获阶段，选中时阻止默认行为
  useEffect(() => {
    if (!isMarkdownPractice || verify) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return

      // 顶栏控件/下拉框自己的方向键行为优先，避免抢焦点
      const target = event.target as HTMLElement | null
      if (target?.closest('select, header, nav, [role="listbox"]')) return

      const key = event.key
      if (key !== 'ArrowUp' && key !== 'ArrowDown' && key !== 'Enter') {
        if (selection) setSelection(null)
        return
      }

      const result = reducePanelKey(selection, key, addDisplay.length, rmDisplay.length)
      if (!result.handled) {
        if (selection) setSelection(null)
        return
      }

      event.preventDefault()
      event.stopPropagation()

      if (result.action === 'add' && selection?.section === 'add') {
        const item = addDisplay[selection.index]
        setSelection(null)
        if (item) void handleAdd(item)
        return
      }
      if (result.action === 'undo' && selection?.section === 'rm') {
        const item = rmDisplay[selection.index]
        setSelection(null)
        if (item) startVerify(item)
        return
      }
      setSelection(result.selection)
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [addDisplay, handleAdd, isMarkdownPractice, rmDisplay, selection, startVerify, verify])

  if (!isMarkdownPractice || !state || !dispatch) return null

  const isActive = (section: 'add' | 'rm', index: number) => selection?.section === section && selection.index === index

  return (
    <div className="fixed bottom-[76px] right-6 z-30 w-64 rounded-xl border border-gray-200 bg-white/95 p-3 text-xs shadow-xl backdrop-blur dark:border-gray-600 dark:bg-gray-800/95">
      <div className="customized-scrollbar max-h-[60vh] overflow-y-auto">
        {addDisplay.length > 0 && (
          <ul className="space-y-1">
            {addDisplay.map((item, index) => (
              <li
                key={`add-${item.time}`}
                data-active={isActive('add', index) ? 'true' : undefined}
                className={`flex items-center justify-between gap-2 rounded px-1 py-0.5 ${
                  isActive('add', index) ? 'bg-indigo-50 dark:bg-indigo-900/40' : ''
                }`}
              >
                <span className="min-w-0 truncate text-gray-600 dark:text-gray-300">{item.word}</span>
                <button
                  type="button"
                  aria-label={`加入 ${item.word}`}
                  onClick={(event) => {
                    event.currentTarget.blur()
                    setSelection(null)
                    void handleAdd(item)
                  }}
                  className="shrink-0 rounded px-1.5 py-0.5 text-[11px] text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/30"
                >
                  加入
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="my-2 border-t border-dashed border-gray-200 dark:border-gray-600" />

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
        ) : (
          <ul className="space-y-1">
            {rmDisplay.map((item, index) => (
              <li
                key={`${item.listId}-${item.index}-${item.word}`}
                data-active={isActive('rm', index) ? 'true' : undefined}
                className={`flex items-center justify-between gap-2 rounded px-1 py-0.5 ${
                  isActive('rm', index) ? 'bg-indigo-50 dark:bg-indigo-900/40' : ''
                }`}
              >
                <span className="min-w-0 truncate text-gray-600 dark:text-gray-300">{item.word}</span>
                <button
                  type="button"
                  aria-label={`撤销 ${item.word}`}
                  disabled={state.isFinished}
                  onClick={(event) => {
                    event.currentTarget.blur()
                    setSelection(null)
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
      </div>

      <div className="mt-2 grid grid-cols-2 gap-3 border-t border-gray-100 pt-2 dark:border-gray-700">
        <div className="min-w-0">
          <label className="flex w-full max-w-[108px] cursor-pointer items-center gap-1 rounded border border-gray-300 px-1.5 py-0.5 dark:border-gray-600">
            <span aria-hidden className="h-2 w-2 shrink-0 rounded-[2px] bg-indigo-500 dark:bg-indigo-400" />
            <select
              aria-label="选择加入列表"
              value={correctTargetListId === null ? 'default' : String(correctTargetListId)}
              onChange={(event) => handleAddTarget(event.target.value === 'default' ? null : Number(event.target.value))}
              className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[10px] leading-4 text-gray-600 outline-none dark:text-gray-300"
            >
              <option value="default">默认（同错题本）</option>
              <option value={0}>错题本</option>
              {lists.map((list) => (
                <option key={list.id} value={list.id}>
                  {list.name}
                </option>
              ))}
            </select>
          </label>
          <p className="mt-1 text-[10px] leading-3 text-gray-400">↑ 选正确词，↓/Enter 加入；默认同错题本</p>
        </div>
        <div className="min-w-0">
          <label className="flex w-full max-w-[108px] cursor-pointer items-center gap-1 rounded border border-gray-300 px-1.5 py-0.5 dark:border-gray-600">
            <span aria-hidden className="h-2 w-2 shrink-0 rounded-[2px] bg-red-500 dark:bg-red-400" />
            <select
              aria-label="选择错题本列表"
              value={targetListId}
              onChange={(event) => handleRmTarget(Number(event.target.value))}
              className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[10px] leading-4 text-gray-600 outline-none dark:text-gray-300"
            >
              <option value={0}>错题本</option>
              {lists.map((list) => (
                <option key={list.id} value={list.id}>
                  {list.name}
                </option>
              ))}
            </select>
          </label>
          <p className="mt-1 text-[10px] leading-3 text-gray-400">↓ 选错题，↑/Enter 验证撤销；切换清空候选</p>
        </div>
      </div>

      {notice && <p className="mt-2 text-[11px] text-indigo-500">{notice}</p>}
    </div>
  )
}
