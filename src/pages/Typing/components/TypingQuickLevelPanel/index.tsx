import { autoLevelTogglePatch, entryStatsToDbPatch } from '@/core/practice/entry-stats'
import { getItemStats } from '@/core/practice/item-stats'
import { applyManualLevel } from '@/core/practice/level'
import { TypingContext, TypingStateActionType } from '@/pages/Typing/store'
import { dictationStatsSourceAtom, isMarkdownPracticeAtom, listPracticeAtom, wordDictationConfigAtom } from '@/store'
import { getUTCUnixTimestamp } from '@/utils'
import { db } from '@/utils/db'
import { updateWordListItemStats } from '@/utils/db/word-list'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAtomValue } from 'jotai'
import { Bot, Plus, X } from 'lucide-react'
import { useContext, useEffect, useState } from 'react'

/**
 * 左侧快捷熟练度面板。
 * 只对当前列表条目生效；普通内置词库没有 entryId，不显示。
 */
export default function TypingQuickLevelPanel() {
  const { state, dispatch } = useContext(TypingContext) ?? {}
  const isMarkdownPractice = useAtomValue(isMarkdownPracticeAtom)
  const listPractice = useAtomValue(listPracticeAtom)
  const wordDictationConfig = useAtomValue(wordDictationConfigAtom)
  const dictationStatsSource = useAtomValue(dictationStatsSourceAtom)
  const [notice, setNotice] = useState('')
  const isDictationMode = wordDictationConfig.isOpen && dictationStatsSource === 'dictation'
  const currentWord = state?.chapterData.words[state.chapterData.index]
  const entryId = currentWord?.entryId
  const item = useLiveQuery(async () => (entryId === undefined ? undefined : db.wordListItems.get(entryId)), [entryId])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 1600)
    return () => window.clearTimeout(timer)
  }, [notice])

  if (!state || !dispatch || state.isFinished || !currentWord || entryId === undefined) return null
  if (!listPractice && !isMarkdownPractice) return null
  if (!item) return null

  const stats = getItemStats(item, isDictationMode ? 'dictation' : 'typing')
  const level = stats.level
  const correctCount = stats.correctCount
  const modeLabel = isDictationMode ? '默写' : '打字'
  const boldCount = currentWord.markdown?.boldCount ?? 1
  const autoLevelDisabled = stats.autoLevelDisabled

  const writeStats = async (nextLevel: number, mastered = false) => {
    const next = mastered ? { ...applyManualLevel(stats, 4), mastered: true } : applyManualLevel(stats, nextLevel)
    const payload = {
      level: next.level,
      streak: next.streak,
      correctCount: next.correctCount,
      rusty: next.rusty,
      mastered: next.mastered,
      autoLevelDisabled: next.autoLevelDisabled,
    }
    const now = getUTCUnixTimestamp()
    await updateWordListItemStats(
      entryId,
      entryStatsToDbPatch(next, isDictationMode ? 'dictation' : 'typing', now, mastered ? now : undefined),
    )
    dispatch({ type: TypingStateActionType.SET_CURRENT_ENTRY_STATS, payload })
    setNotice(mastered ? '已设为永久不再出现' : `已设为 Lv.${next.level}`)
  }

  const toggleAutoLevel = async () => {
    const next = !autoLevelDisabled
    await updateWordListItemStats(entryId, autoLevelTogglePatch(isDictationMode ? 'dictation' : 'typing', next))
    dispatch({
      type: TypingStateActionType.SET_CURRENT_ENTRY_STATS,
      payload: {
        level: stats.level,
        streak: stats.streak,
        correctCount: stats.correctCount,
        rusty: stats.rusty,
        mastered: stats.mastered,
        autoLevelDisabled: next,
      },
    })
    setNotice(next ? '已关闭自动熟练度' : '已开启自动熟练度')
  }

  return (
    <div className="fixed bottom-6 left-6 z-30 w-64 rounded-xl border border-gray-200 bg-white/95 p-3 text-xs shadow-xl backdrop-blur dark:border-gray-600 dark:bg-gray-800/95">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="font-medium text-gray-600 dark:text-gray-300">当前词</p>
        <span className="text-[10px] text-gray-400">{modeLabel}</span>
      </div>
      <p className="truncate text-sm text-gray-700 dark:text-gray-100" title={currentWord.name}>
        {currentWord.name}
      </p>
      <p className="mt-0.5 text-[11px] text-gray-400">
        Lv.{level} · 连续 {stats.streak} 次{boldCount > 1 ? ` · 单元 ${boldCount} 词` : ''}
      </p>
      <div className="mt-3 flex items-center gap-1.5">
        <button
          type="button"
          aria-label="熟练度加一"
          title="熟练度 +1"
          disabled={level >= 4 || stats.mastered}
          onClick={() => void writeStats(Math.min(4, level + 1))}
          className="min-w-8 flex h-8 items-center justify-center rounded-lg border border-gray-200 px-2 text-gray-500 hover:border-indigo-300 hover:text-indigo-500 disabled:opacity-40 dark:border-gray-600 dark:text-gray-300"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="设为 3 级"
          title="设为 Lv.3"
          disabled={level === 3 || stats.mastered}
          onClick={() => void writeStats(3)}
          className="min-w-10 flex h-8 items-center justify-center rounded-lg border border-gray-200 px-2 font-mono text-xs text-gray-500 hover:border-indigo-300 hover:text-indigo-500 disabled:opacity-40 dark:border-gray-600 dark:text-gray-300"
        >
          3↑
        </button>
        <button
          type="button"
          aria-label="设为 4 级"
          title="设为 Lv.4"
          disabled={level === 4 || stats.mastered}
          onClick={() => void writeStats(4)}
          className="min-w-10 flex h-8 items-center justify-center rounded-lg border border-gray-200 px-2 font-mono text-xs text-gray-500 hover:border-indigo-300 hover:text-indigo-500 disabled:opacity-40 dark:border-gray-600 dark:text-gray-300"
        >
          4↑
        </button>
        <button
          type="button"
          aria-label="永久不再出现"
          title="永久不再出现"
          disabled={stats.mastered}
          onClick={() => void writeStats(4, true)}
          className="min-w-8 flex h-8 items-center justify-center rounded-lg border border-red-100 px-2 text-red-400 hover:border-red-300 hover:bg-red-50 disabled:opacity-40 dark:border-red-900/60 dark:hover:bg-red-900/20"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-2 flex items-center justify-between border-t border-gray-100 pt-2 dark:border-gray-700">
        <span className="text-[11px] text-gray-400">自动熟练度</span>
        <button
          type="button"
          aria-label={autoLevelDisabled ? '开启自动熟练度' : '关闭自动熟练度'}
          aria-pressed={!autoLevelDisabled}
          title={autoLevelDisabled ? '点击恢复自动管理' : '关闭后不再根据输入对错自动调整熟练度'}
          onClick={() => void toggleAutoLevel()}
          className={`flex h-6 items-center gap-1 rounded-md border px-2 text-[10px] ${
            autoLevelDisabled
              ? 'border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-400'
              : 'border-gray-200 text-gray-500 hover:border-indigo-300 hover:text-indigo-500 dark:border-gray-600 dark:text-gray-300'
          }`}
        >
          <Bot className="h-3 w-3" />
          {autoLevelDisabled ? '已关闭' : '开启'}
        </button>
      </div>
      {notice && <p className="mt-2 text-[11px] text-indigo-500">{notice}</p>}
    </div>
  )
}
