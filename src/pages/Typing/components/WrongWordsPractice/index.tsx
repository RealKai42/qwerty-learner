import { TypingContext, TypingStateActionType } from '../../store'
import Tooltip from '@/components/Tooltip'
import { wrongWordsPracticeConfigAtom } from '@/store'
import classNames from 'classnames'
import { useAtom } from 'jotai'
import { useContext } from 'react'

/**
 * 错词加练：本次练习中打错的词，可以一键追加到练习队列末尾再练一遍。
 * 追加的副本带 retry 标记，不计入本章节的统计。
 */
export default function WrongWordsPractice() {
  const { state, dispatch } = useContext(TypingContext) ?? {}
  const [config, setConfig] = useAtom(wrongWordsPracticeConfigAtom)

  if (!state || !dispatch) return null

  const appended = new Set(state.chapterData.appendedWrongIndexes)
  const pending = state.chapterData.userInputLogs.reduce((count, log, index) => {
    if (log.wrongCount <= 0 || appended.has(index)) return count
    return count + 1
  }, 0)

  return (
    <div className="flex items-center gap-1">
      <Tooltip content="错词加练：把本次打错的词追加到队尾">
        <button
          type="button"
          onClick={() => setConfig({ ...config, isOpen: !config.isOpen })}
          className={classNames(
            'rounded-lg border px-2 py-1 text-xs transition-colors',
            config.isOpen
              ? 'border-indigo-300 bg-indigo-50 text-indigo-600 dark:border-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300'
              : 'border-gray-200 text-gray-400 hover:text-indigo-500 dark:border-gray-600 dark:text-gray-400',
          )}
        >
          错词加练
        </button>
      </Tooltip>

      {config.isOpen && pending > 0 && (
        <button
          type="button"
          onClick={() => dispatch({ type: TypingStateActionType.APPEND_WRONG_WORDS })}
          className="my-btn-primary rounded-lg px-2 py-1 text-xs"
          title="把本次打错的词追加到队尾"
        >
          加练 {pending}
        </button>
      )}
    </div>
  )
}
