import Tooltip from '@/components/Tooltip'
import { wrongWordsPracticeConfigAtom } from '@/store'
import classNames from 'classnames'
import { useAtom } from 'jotai'

/**
 * 错词加练：打错的词自动追加到队尾重练（持久化开关）。
 * 追加逻辑在 typing store 的 REPORT_WRONG_WORD 里，这里只负责开关。
 */
export default function WrongWordsPractice() {
  const [config, setConfig] = useAtom(wrongWordsPracticeConfigAtom)

  return (
    <Tooltip content="错词加练：打错的词自动追加到练习队列末尾再练一遍">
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
  )
}
